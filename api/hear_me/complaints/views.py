from django.contrib.auth import authenticate, get_user_model, login, logout
from django.core.exceptions import ValidationError
from django.db import transaction
from django.db.models import Count, Q
from django.http import HttpResponse
from django.middleware.csrf import get_token
from django.utils import timezone
from django.utils.decorators import method_decorator
from django.views.decorators.csrf import csrf_protect, ensure_csrf_cookie
from rest_framework import generics, status
from rest_framework.permissions import AllowAny, IsAdminUser
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle
from rest_framework.views import APIView

from hear_me.categories import CATEGORY_LABELS
from hear_me.resources.models import CaseReferral
from hear_me.resources.referrals import (
    categories_for_case,
    serialize_published_referrals,
    serialize_resource,
    verified_resources_for_case,
)
from .categories import COMPLAINT_CATEGORY_LABELS
from .models import (
    CHANNEL_CHOICES,
    CLOSED_STATUSES,
    IDENTITY_CHOICES,
    PRIORITY_CHOICES,
    STATUS_CHOICES,
    Complaint,
)
from .serializers import (
    AdminCaseUpdateSerializer,
    AdminComplaintListSerializer,
    AdminComplaintSerializer,
    ComplaintCreateSerializer,
    ComplaintStatusSerializer,
    SupportReferralPublishSerializer,
)
from .services import (
    apply_sla_escalations,
    create_complaint,
    get_case_by_code,
    lookup_case,
    report_again as add_repeat,
    update_case,
)
from .ussd_engine import handle_ussd

STATUS_MESSAGES = {
    "submitted": "Your report was received. A case worker will review it.",
    "acknowledged": "A case worker has acknowledged your report.",
    "in_review": "Your report is being reviewed.",
    "referred": "Your case was referred to a support service.",
    "resolved": "Your case was marked resolved.",
    "closed": "Your case was closed.",
}


def build_status_payload(complaint):
    payload = dict(ComplaintStatusSerializer(complaint).data)
    payload["message"] = STATUS_MESSAGES.get(
        complaint.status, "Your case is being handled."
    )
    payload["support_recommendations"] = serialize_published_referrals(complaint)
    return payload


STATUS_VALUES = {value for value, _label in STATUS_CHOICES}
PRIORITY_VALUES = {value for value, _label in PRIORITY_CHOICES}
CHANNEL_VALUES = {value for value, _label in CHANNEL_CHOICES}
IDENTITY_VALUES = {value for value, _label in IDENTITY_CHOICES}


class ComplaintCreateThrottle(AnonRateThrottle):
    scope = "complaint_create"


class ComplaintLookupThrottle(AnonRateThrottle):
    scope = "complaint_lookup"


class LoginThrottle(AnonRateThrottle):
    scope = "auth_login"


class ComplaintCreateView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_classes = [ComplaintCreateThrottle]

    def post(self, request):
        serializer = ComplaintCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        contact_method = data.get("contact_method", "none")
        complaint, pin = create_complaint(
            category=data["category"],
            description=data.get("description", ""),
            channel=data.get("channel", "web"),
            identity=data.get("identity", "anonymous"),
            contact_method=contact_method,
            safe_contact=data.get("safe_contact", ""),
            immediate_danger=data.get("immediate_danger", False),
            phone=data.get("safe_contact", "")
            if contact_method in ("sms", "call")
            else "",
        )
        return Response(
            {
                "case_code": complaint.case_code,
                "pin": pin,
                "status": complaint.status,
                "status_display": complaint.get_status_display(),
                "priority": complaint.priority,
                "channel": complaint.channel,
            },
            status=status.HTTP_201_CREATED,
        )


class ComplaintLookupView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_classes = [ComplaintLookupThrottle]

    def post(self, request):
        case_code = str(request.data.get("case_code", "")).strip()
        pin = str(request.data.get("pin", "")).strip()
        if not (
            len(case_code) == 8
            and case_code.isdigit()
            and len(pin) == 4
            and pin.isdigit()
        ):
            return Response(
                {"error": "not_found"}, status=status.HTTP_404_NOT_FOUND
            )
        complaint = lookup_case(case_code, pin)
        if not complaint:
            return Response(
                {"error": "not_found"}, status=status.HTTP_404_NOT_FOUND
            )
        return Response(build_status_payload(complaint))


class ComplaintCategoriesView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]

    def get(self, request):
        return Response(
            {
                "categories": [
                    {"id": category_id, "display_name": label}
                    for category_id, label in COMPLAINT_CATEGORY_LABELS.items()
                ]
            }
        )


class AdminComplaintListView(generics.ListAPIView):
    permission_classes = [IsAdminUser]
    serializer_class = AdminComplaintListSerializer

    def get_queryset(self):
        apply_sla_escalations()
        queryset = Complaint.objects.all()
        params = self.request.query_params

        status_param = params.get("status")
        priority = params.get("priority")
        channel = params.get("channel")
        identity = params.get("identity")
        assigned = params.get("assigned")
        escalated = str(params.get("escalated", "")).lower() in ("1", "true", "yes")
        overdue = str(params.get("overdue", "")).lower() in ("1", "true", "yes")
        search = params.get("search", "").strip()

        if status_param:
            queryset = (
                queryset.filter(status=status_param)
                if status_param in STATUS_VALUES
                else queryset.none()
            )
        if priority:
            queryset = (
                queryset.filter(priority=priority)
                if priority in PRIORITY_VALUES
                else queryset.none()
            )
        if channel:
            queryset = (
                queryset.filter(channel=channel)
                if channel in CHANNEL_VALUES
                else queryset.none()
            )
        if identity:
            queryset = (
                queryset.filter(identity=identity)
                if identity in IDENTITY_VALUES
                else queryset.none()
            )
        if assigned == "unassigned":
            queryset = queryset.filter(assigned_to="")
        elif assigned == "me":
            username = self.request.user.get_username()
            queryset = queryset.filter(assigned_to=username)
        elif assigned:
            queryset = queryset.filter(assigned_to__iexact=assigned)
        if escalated:
            queryset = queryset.filter(escalated=True)
        if overdue:
            queryset = queryset.filter(
                response_due_at__lt=timezone.now()
            ).exclude(status__in=CLOSED_STATUSES)
        if search:
            queryset = queryset.filter(
                Q(case_code__icontains=search)
                | Q(category__icontains=search)
                | Q(assigned_to__icontains=search)
                | Q(description__icontains=search)
            )
        return queryset


class AdminComplaintSummaryView(APIView):
    permission_classes = [IsAdminUser]

    def get(self, request):
        apply_sla_escalations()
        now = timezone.now()
        queryset = Complaint.objects.all()
        open_filter = ~Q(status__in=CLOSED_STATUSES)
        counts = queryset.aggregate(
            total=Count("id"),
            open=Count("id", filter=open_filter),
            overdue=Count(
                "id",
                filter=Q(response_due_at__lt=now) & open_filter,
            ),
            unassigned=Count(
                "id",
                filter=Q(assigned_to="") & open_filter,
            ),
            escalated=Count(
                "id",
                filter=Q(escalated=True) & open_filter,
            ),
            immediate_danger=Count(
                "id",
                filter=Q(immediate_danger=True) & open_filter,
            ),
        )

        by_status = {value: 0 for value in STATUS_VALUES}
        for row in queryset.values("status").annotate(count=Count("id")):
            by_status[row["status"]] = row["count"]

        by_priority = {value: 0 for value in PRIORITY_VALUES}
        for row in queryset.filter(open_filter).values("priority").annotate(count=Count("id")):
            by_priority[row["priority"]] = row["count"]

        by_channel = {value: 0 for value in CHANNEL_VALUES}
        for row in queryset.values("channel").annotate(count=Count("id")):
            by_channel[row["channel"]] = row["count"]

        recent = queryset.order_by("-created_at")[:5]
        return Response(
            {
                **counts,
                "by_status": by_status,
                "by_priority": by_priority,
                "by_channel": by_channel,
                "recent": AdminComplaintListSerializer(recent, many=True).data,
            }
        )


class AdminComplaintDetailView(generics.RetrieveUpdateAPIView):
    permission_classes = [IsAdminUser]
    serializer_class = AdminComplaintSerializer
    lookup_field = "case_code"
    queryset = Complaint.objects.all()

    def retrieve(self, request, *args, **kwargs):
        complaint = self.get_object()
        return Response(build_admin_complaint_payload(complaint))

    def update(self, request, *args, **kwargs):
        complaint = self.get_object()
        previous_status = complaint.status
        previous_assignee = complaint.assigned_to
        previous_escalated = complaint.escalated
        allowed_fields = {
            "status",
            "priority",
            "assigned_to",
            "escalated",
            "note",
            "note_category",
        }
        unexpected = set(request.data.keys()) - allowed_fields
        if unexpected:
            return Response(
                {"error": "unexpected_fields", "fields": sorted(unexpected)},
                status=status.HTTP_400_BAD_REQUEST,
            )
        serializer = AdminCaseUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = dict(serializer.validated_data)
        note = data.pop("note", "")
        actor = request.user.get_username() or "case_worker"
        try:
            complaint = update_case(complaint, note=note, actor=actor, **data)
        except ValidationError as error:
            messages = error.messages or [str(error)]
            return Response(
                {"error": "invalid_case_update", "detail": messages},
                status=status.HTTP_400_BAD_REQUEST,
            )
        from hear_me.staff.models import AdministrativeAudit

        actions = []
        if complaint.status != previous_status:
            actions.append(("case_status_updated", {"previous": previous_status, "new": complaint.status}))
        if complaint.assigned_to != previous_assignee:
            actions.append(("case_assigned", {"previous": previous_assignee, "new": complaint.assigned_to}))
        if complaint.escalated and complaint.escalated != previous_escalated:
            actions.append(("case_escalated", {"escalated": True}))
        for action, detail in actions:
            AdministrativeAudit.objects.create(
                action=action,
                actor=request.user,
                target_type="complaint",
                target_id=complaint.case_code,
                detail=detail,
            )
        return Response(build_admin_complaint_payload(complaint))


def build_admin_complaint_payload(complaint):
    categories = categories_for_case(complaint)
    return {
        **AdminComplaintSerializer(complaint).data,
        "support_suggestion_categories": [
            {"id": category, "display_name": CATEGORY_LABELS.get(category, category)}
            for category in categories
        ],
        "suggested_support_resources": [
            serialize_resource(resource)
            for resource in verified_resources_for_case(complaint)
        ],
        "published_support_recommendations": serialize_published_referrals(complaint),
    }


class AdminCaseSupportReferralView(APIView):
    permission_classes = [IsAdminUser]

    def put(self, request, case_code):
        complaint = get_case_by_code(case_code)
        if not complaint:
            return Response({"error": "not_found"}, status=status.HTTP_404_NOT_FOUND)

        serializer = SupportReferralPublishSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        resource_ids = data.get("resource_ids")
        resources = []
        if resource_ids is not None:
            allowed_resources = verified_resources_for_case(complaint).filter(
                id__in=resource_ids
            )
            resources = list(allowed_resources)
            if len(resources) != len(resource_ids):
                return Response(
                    {"error": "resources_must_be_verified_and_relevant"},
                    status=status.HTTP_400_BAD_REQUEST,
                )

        from hear_me.staff.models import AdministrativeAudit

        with transaction.atomic():
            if "recommendation_text" in data:
                recommendation = data["recommendation_text"].strip()
                if recommendation != complaint.staff_recommendation:
                    complaint.staff_recommendation = recommendation
                    complaint.save(update_fields=["staff_recommendation", "updated_at"])
                    AdministrativeAudit.objects.create(
                        action="staff_recommendation_updated",
                        actor=request.user,
                        target_type="complaint",
                        target_id=complaint.case_code,
                        detail={"has_recommendation": bool(recommendation)},
                    )
            if resource_ids is not None:
                CaseReferral.objects.filter(complaint=complaint).exclude(
                    resource_id__in=resource_ids
                ).delete()
                for resource in resources:
                    CaseReferral.objects.update_or_create(
                        complaint=complaint,
                        resource=resource,
                        defaults={"reviewed_by": request.user},
                    )
                AdministrativeAudit.objects.create(
                    action=(
                        "support_recommendations_published"
                        if resource_ids
                        else "support_recommendations_cleared"
                    ),
                    actor=request.user,
                    target_type="complaint",
                    target_id=complaint.case_code,
                    detail={"resource_ids": resource_ids},
                )

        return Response(build_admin_complaint_payload(complaint))


class AdminStaffListView(APIView):
    permission_classes = [IsAdminUser]

    def get(self, request):
        users = get_user_model().objects.filter(is_active=True, is_staff=True).order_by("username")
        return Response(
            [
                {
                    "id": user.id,
                    "username": user.get_username(),
                    "first_name": user.first_name,
                    "last_name": user.last_name,
                }
                for user in users
            ]
        )


@method_decorator(ensure_csrf_cookie, name="dispatch")
class AuthCsrfView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]

    def get(self, request):
        return Response({"csrfToken": get_token(request)})


@method_decorator(csrf_protect, name="dispatch")
class AuthLoginView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_classes = [LoginThrottle]

    def post(self, request):
        username = str(request.data.get("username", "")).strip()
        password = str(request.data.get("password", "")).strip()
        user = authenticate(request, username=username, password=password)
        if not user or not user.is_staff:
            return Response({"error": "invalid_credentials"}, status=403)
        login(request, user)
        return Response(
            {
                "username": user.get_username(),
                "is_staff": True,
                "is_superuser": user.is_superuser,
            }
        )


class AuthMeView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        is_staff = bool(request.user.is_authenticated and request.user.is_staff)
        return Response(
            {
                "authenticated": is_staff,
                "username": request.user.get_username() if is_staff else "",
                "is_staff": is_staff,
                "is_superuser": bool(request.user.is_authenticated and request.user.is_superuser),
            }
        )


class AuthLogoutView(APIView):
    permission_classes = [IsAdminUser]

    def post(self, request):
        logout(request)
        return Response({"ok": True})


class _UssdDeps:
    def __init__(self, session_id, phone):
        self.session_id = session_id
        self.phone = phone

    def create_case(self, *, category, immediate_danger, identity, contact_method):
        complaint, pin = create_complaint(
            category=category,
            channel="ussd",
            identity=identity,
            contact_method=contact_method,
            immediate_danger=immediate_danger,
            phone=self.phone if contact_method in ("sms", "call") else "",
            source_session=self.session_id,
        )
        return {
            "case_code": complaint.case_code,
            "pin": pin,
            "status": complaint.status,
            "escalated": complaint.escalated,
            "is_new": pin is not None,
        }

    def get_case(self, code):
        complaint = get_case_by_code(code)
        if not complaint:
            return None
        return {
            "case_code": complaint.case_code,
            "status": complaint.status,
            "escalated": complaint.escalated,
        }

    def report_again(self, code):
        complaint = get_case_by_code(code)
        if not complaint:
            return None
        complaint = add_repeat(complaint)
        return {
            "case_code": complaint.case_code,
            "status": complaint.status,
            "escalated": complaint.escalated,
        }


class UssdView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]

    def post(self, request):
        data = request.data
        session_id = str(data.get("sessionId") or data.get("session_id") or "")
        phone = str(data.get("phoneNumber") or data.get("phone_number") or "")
        text = str(data.get("text") or "")
        deps = _UssdDeps(session_id=session_id, phone=phone)
        result = handle_ussd(text, deps)
        return HttpResponse(result["reply"], content_type="text/plain")
