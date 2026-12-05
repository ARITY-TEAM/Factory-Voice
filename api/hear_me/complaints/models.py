from django.db import models
from django.utils import timezone

from .categories import COMPLAINT_CATEGORY_CHOICES

CHANNEL_CHOICES = (
    ("web", "Website"),
    ("ussd", "USSD"),
    ("missed_call", "Missed call"),
    ("peer", "Peer representative"),
)

IDENTITY_CHOICES = (
    ("anonymous", "Anonymous"),
    ("confidential", "Confidential follow-up"),
)

CONTACT_METHOD_CHOICES = (
    ("none", "No contact"),
    ("sms", "SMS"),
    ("call", "Phone call"),
    ("peer", "Peer representative"),
)

PRIORITY_CHOICES = (
    ("normal", "Normal"),
    ("serious", "Serious"),
    ("emergency", "Emergency"),
)

STATUS_CHOICES = (
    ("submitted", "Submitted"),
    ("acknowledged", "Acknowledged"),
    ("in_review", "In review"),
    ("referred", "Referred"),
    ("resolved", "Resolved"),
    ("closed", "Closed"),
)

CLOSED_STATUSES = ("resolved", "closed")


class Complaint(models.Model):
    case_code = models.CharField(max_length=12, unique=True)
    pin_hash = models.CharField(max_length=128)
    category = models.CharField(max_length=64, choices=COMPLAINT_CATEGORY_CHOICES)
    description = models.TextField(blank=True, default="")
    channel = models.CharField(max_length=20, choices=CHANNEL_CHOICES, default="web")
    identity = models.CharField(
        max_length=20, choices=IDENTITY_CHOICES, default="anonymous"
    )
    contact_method = models.CharField(
        max_length=20, choices=CONTACT_METHOD_CHOICES, default="none"
    )
    safe_contact = models.CharField(max_length=120, blank=True, default="")
    immediate_danger = models.BooleanField(default=False)
    staff_recommendation = models.TextField(blank=True, default="")
    priority = models.CharField(
        max_length=20, choices=PRIORITY_CHOICES, default="normal"
    )
    status = models.CharField(
        max_length=20, choices=STATUS_CHOICES, default="submitted"
    )
    assigned_to = models.CharField(max_length=120, blank=True, default="")
    escalated = models.BooleanField(default=False)
    response_due_at = models.DateTimeField(null=True, blank=True)
    report_count = models.PositiveIntegerField(default=1)
    phone_hmac = models.CharField(max_length=64, blank=True, default="")
    source_session = models.CharField(max_length=120, blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["status"], name="complaint_status_idx"),
            models.Index(fields=["priority"], name="complaint_priority_idx"),
            models.Index(fields=["channel"], name="complaint_channel_idx"),
            models.Index(fields=["escalated"], name="complaint_escalated_idx"),
            models.Index(fields=["-created_at"], name="complaint_created_idx"),
            models.Index(fields=["response_due_at"], name="complaint_due_idx"),
            models.Index(fields=["source_session"], name="complaint_session_idx"),
        ]
        constraints = [
            models.UniqueConstraint(
                fields=["channel", "source_session"],
                condition=~models.Q(source_session=""),
                name="uniq_complaint_channel_session",
            )
        ]

    def __str__(self):
        return f"{self.case_code} ({self.get_status_display()})"

    @property
    def is_overdue(self):
        if not self.response_due_at:
            return False
        if self.status in CLOSED_STATUSES:
            return False
        return timezone.now() > self.response_due_at


class CaseUpdate(models.Model):
    NOTE_CATEGORY_CHOICES = (
        ("follow_up", "Follow-up action"),
        ("contact_attempt", "Contact attempt"),
        ("investigation", "Investigation update"),
        ("safety", "Safety concern"),
        ("general", "General case note"),
    )

    complaint = models.ForeignKey(
        Complaint, related_name="updates", on_delete=models.CASCADE
    )
    status = models.CharField(
        max_length=20, choices=STATUS_CHOICES, default="submitted"
    )
    note = models.TextField(blank=True, default="")
    note_category = models.CharField(
        max_length=20,
        choices=NOTE_CATEGORY_CHOICES,
        default="general",
    )
    actor = models.CharField(max_length=120, blank=True, default="case_worker")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.complaint.case_code}: {self.get_status_display()}"


class CaseAssignment(models.Model):
    ASSIGNMENT_TYPE_CHOICES = (
        ("automatic", "Automatic"),
        ("manual", "Manual"),
    )

    complaint = models.ForeignKey(
        Complaint,
        related_name="assignment_history",
        on_delete=models.CASCADE,
    )
    previous_assignee = models.CharField(max_length=120, blank=True, default="")
    assigned_to = models.CharField(max_length=120, blank=True, default="")
    actor = models.CharField(max_length=120, blank=True, default="system")
    assignment_type = models.CharField(
        max_length=20,
        choices=ASSIGNMENT_TYPE_CHOICES,
        default="manual",
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at", "-id"]

    def __str__(self):
        return f"{self.complaint.case_code}: {self.previous_assignee} -> {self.assigned_to}"
