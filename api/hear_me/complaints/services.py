from datetime import timedelta

from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError
from django.db import IntegrityError, transaction
from django.utils import timezone

from .models import (
    CLOSED_STATUSES,
    PRIORITY_CHOICES,
    STATUS_CHOICES,
    CaseUpdate,
    Complaint,
)
from .privacy import (
    generate_case_code,
    generate_pin,
    hash_pin,
    phone_hmac,
    verify_pin,
)

SERIOUS_CATEGORIES = {"sexual_harassment", "threats"}

SLA_HOURS = {
    "emergency": 4,
    "serious": 24,
    "normal": 72,
}

STATUS_VALUES = {value for value, _label in STATUS_CHOICES}
PRIORITY_VALUES = {value for value, _label in PRIORITY_CHOICES}

ALLOWED_STATUS_TRANSITIONS = {
    "submitted": {"acknowledged", "in_review", "referred", "resolved", "closed"},
    "acknowledged": {"in_review", "referred", "resolved", "closed"},
    "in_review": {"referred", "resolved", "closed"},
    "referred": {"in_review", "resolved", "closed"},
    "resolved": {"closed"},
    "closed": set(),
}


def _sla_hours(priority):
    configured = getattr(settings, "COMPLAINT_SLA_HOURS", None)
    if isinstance(configured, dict):
        return int(configured.get(priority, SLA_HOURS.get(priority, 72)))
    return SLA_HOURS.get(priority, 72)


def derive_priority(category, immediate_danger):
    if immediate_danger:
        return "emergency"
    if category in SERIOUS_CATEGORIES:
        return "serious"
    return "normal"


def _unique_case_code():
    for _ in range(20):
        candidate = generate_case_code()
        if not Complaint.objects.filter(case_code=candidate).exists():
            return candidate
    raise RuntimeError("Could not allocate a unique case code")


def _add_update(complaint, note, actor, note_category="general"):
    CaseUpdate.objects.create(
        complaint=complaint,
        status=complaint.status,
        note=note,
        actor=actor,
        note_category=note_category,
    )


def create_complaint(
    *,
    category,
    description="",
    channel="web",
    identity="anonymous",
    contact_method="none",
    safe_contact="",
    immediate_danger=False,
    phone="",
    source_session="",
):
    if identity == "anonymous":
        contact_method = "none"
        safe_contact = ""
        phone = ""
    elif contact_method not in ("sms", "call"):
        safe_contact = ""
        phone = ""

    # Idempotent per USSD session so provider retries cannot duplicate.
    if source_session:
        existing = Complaint.objects.filter(
            channel=channel, source_session=source_session
        ).first()
        if existing:
            return existing, None

    priority = derive_priority(category, immediate_danger)
    now = timezone.now()
    pin = generate_pin()

    stored_phone_hmac = ""
    stored_safe_contact = ""
    if identity == "confidential" and contact_method in ("sms", "call"):
        stored_safe_contact = (safe_contact or "").strip()
        if phone:
            stored_phone_hmac = phone_hmac(phone)

    last_error = None
    for _attempt in range(3):
        try:
            with transaction.atomic():
                complaint = Complaint.objects.create(
                    case_code=_unique_case_code(),
                    pin_hash=hash_pin(pin),
                    category=category,
                    description=(description or "").strip(),
                    channel=channel,
                    identity=identity,
                    contact_method=contact_method,
                    safe_contact=stored_safe_contact,
                    immediate_danger=immediate_danger,
                    priority=priority,
                    status="submitted",
                    escalated=(priority == "emergency"),
                    response_due_at=now + timedelta(hours=_sla_hours(priority)),
                    phone_hmac=stored_phone_hmac,
                    source_session=source_session or "",
                )
                _add_update(complaint, "Case created.", "system")
            return complaint, pin
        except IntegrityError as error:
            last_error = error
            if source_session:
                existing = Complaint.objects.filter(
                    channel=channel, source_session=source_session
                ).first()
                if existing:
                    return existing, None
    raise last_error


def get_case_by_code(case_code):
    return Complaint.objects.filter(case_code=str(case_code or "").strip()).first()


def lookup_case(case_code, pin):
    complaint = get_case_by_code(case_code)
    if not complaint:
        return None
    if not verify_pin(str(pin or "").strip(), complaint.pin_hash):
        return None
    return complaint


def report_again(complaint):
    complaint.report_count += 1
    complaint.status = "submitted"
    complaint.escalated = True
    complaint.save(
        update_fields=["report_count", "status", "escalated", "updated_at"]
    )
    _add_update(complaint, "Worker reported the case again.", "system")
    return complaint


@transaction.atomic
def update_case(
    complaint,
    *,
    status=None,
    priority=None,
    assigned_to=None,
    escalated=None,
    note="",
    note_category="general",
    actor="case_worker",
):
    if status is not None:
        if status not in STATUS_VALUES:
            raise ValidationError("Invalid case status.")
        if status != complaint.status and status not in ALLOWED_STATUS_TRANSITIONS.get(
            complaint.status, set()
        ):
            raise ValidationError(
                f"Cannot change case status from {complaint.status} to {status}."
            )

    if assigned_to is not None:
        assigned_to = assigned_to.strip()
        if assigned_to:
            username_field = get_user_model().USERNAME_FIELD
            staff_member = (
                get_user_model()
                .objects.filter(
                    **{username_field: assigned_to, "is_active": True, "is_staff": True}
                )
                .first()
            )
            if not staff_member:
                raise ValidationError("Assigned user must be an active staff member.")
    changed = False
    previous_priority = complaint.priority
    previous_status = complaint.status
    previous_assignee = complaint.assigned_to
    previous_escalated = complaint.escalated
    if status and status in STATUS_VALUES:
        complaint.status = status
        changed = True
    if priority and priority in PRIORITY_VALUES:
        complaint.priority = priority
        if complaint.status not in CLOSED_STATUSES:
            complaint.response_due_at = timezone.now() + timedelta(
                hours=_sla_hours(priority)
            )
        changed = True
    if assigned_to is not None:
        complaint.assigned_to = assigned_to[:120]
        changed = True
    if escalated is not None:
        if bool(escalated) and complaint.status in CLOSED_STATUSES:
            raise ValidationError("Resolved or closed cases cannot be escalated.")
        complaint.escalated = bool(escalated)
        if complaint.escalated != previous_escalated:
            changed = True

    if changed:
        complaint.save()

    audit_note = note.strip()
    if escalated is True and previous_escalated:
        audit_note = ""
    if not audit_note and priority and complaint.priority != previous_priority:
        audit_note = f"Priority changed to {complaint.get_priority_display()}."
    if not audit_note and status and complaint.status != previous_status:
        previous_display = dict(STATUS_CHOICES).get(previous_status, previous_status)
        audit_note = f"Status changed from {previous_display} to {complaint.get_status_display()}."
    if not audit_note and assigned_to is not None and complaint.assigned_to != previous_assignee:
        audit_note = (
            f"Assignment changed to {complaint.assigned_to}."
            if complaint.assigned_to
            else "Case assignment removed."
        )
    if escalated is not None and complaint.escalated != previous_escalated:
        audit_note = note.strip() or "Case escalated."

    if changed or audit_note:
        _add_update(
            complaint,
            audit_note or "Case updated.",
            actor,
            note_category=note_category,
        )
    return complaint


def apply_sla_escalations():
    now = timezone.now()
    overdue = (
        Complaint.objects.filter(response_due_at__lt=now, escalated=False)
        .exclude(status__in=CLOSED_STATUSES)
    )
    count = 0
    for complaint in overdue:
        complaint.escalated = True
        complaint.save(update_fields=["escalated", "updated_at"])
        _add_update(
            complaint,
            "No response within the agreed time; escalated automatically.",
            "system",
        )
        count += 1
    return count
