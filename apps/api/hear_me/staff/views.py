import hashlib
import secrets
import uuid
from datetime import timedelta

from django.contrib.auth import get_user_model
from django.db import transaction
from django.db.models import Count, Q
from django.db.models.functions import TruncMonth
from django.utils import timezone
from rest_framework.permissions import AllowAny, BasePermission, IsAdminUser, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle
from rest_framework.views import APIView
from rest_framework import status

from hear_me.complaints.models import CLOSED_STATUSES, Complaint
from hear_me.complaints.services import apply_sla_escalations
from .models import AdministrativeAudit, StaffApplication, StaffProfile
from .serializers import (
    StaffApplicationDecisionSerializer,
    StaffApplicationSubmitSerializer,
    StaffAccountUpdateSerializer,
)


def token_hash(token):
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


class ApplicationThrottle(AnonRateThrottle):
    scope = "staff_application"


class ApplicationStatusThrottle(AnonRateThrottle):
    scope = "staff_application_status"


class IsSuperuser(BasePermission):
    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated and request.user.is_superuser)


class StaffApplicationSubmitView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_classes = [ApplicationThrottle]

    def post(self, request):
        serializer = StaffApplicationSubmitSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        existing = StaffApplication.objects.filter(
            official_email=data["official_email"], status=StaffApplication.Status.PENDING
        ).exists()
        if existing:
            return Response(
                {"error": "pending_application_exists"},
                status=status.HTTP_409_CONFLICT,
            )

        status_token = secrets.token_urlsafe(32)
        application = StaffApplication.objects.create(
            reference=f"SA-{uuid.uuid4().hex[:12].upper()}",
            status_token_hash=token_hash(status_token),
            **data,
        )
        AdministrativeAudit.objects.create(
            action="application_submitted",
            actor=None,
            target_type="staff_application",
            target_id=application.reference,
            detail={"status": "PENDING"},
        )
        return Response(
            {
                "reference": application.reference,
                "status": application.status,
                "status_access_token": status_token,
                "submitted_at": application.submitted_at,
            },
            status=status.HTTP_201_CREATED,
        )


class StaffApplicationStatusView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_classes = [ApplicationStatusThrottle]

    def post(self, request):
        reference = str(request.data.get("reference", "")).strip().upper()
        supplied_token = str(request.data.get("status_access_token", "")).strip()
        application = StaffApplication.objects.filter(reference=reference).first()
        if (
            not application
            or not supplied_token
            or not secrets.compare_digest(
                application.status_token_hash, token_hash(supplied_token)
            )
        ):
            return Response({"error": "not_found"}, status=status.HTTP_404_NOT_FOUND)
        explanation = {
            "PENDING": "Your application is awaiting superadmin review.",
            "APPROVED": "Your application was approved. Ask the superadmin for your secure activation link if you have not received it.",
            "DENIED": "Your application was denied.",
        }[application.status]
        return Response(
            {
                "reference": application.reference,
                "status": application.status,
                "submitted_at": application.submitted_at,
                "decision_at": application.decision_at,
                "explanation": explanation,
            }
        )


class StaffApplicationListView(APIView):
    permission_classes = [IsSuperuser]

    def get(self, request):
        queryset = StaffApplication.objects.select_related("provisioned_user").all()
        search = str(request.query_params.get("search", "")).strip()
        application_status = str(request.query_params.get("status", "")).strip().upper()
        if search:
            queryset = queryset.filter(
                Q(reference__icontains=search)
                | Q(full_name__icontains=search)
                | Q(official_email__icontains=search)
                | Q(organization__icontains=search)
            )
        if application_status in ("PENDING", "APPROVED", "DENIED"):
            queryset = queryset.filter(status=application_status)
        return Response(
            [
                {
                    "reference": item.reference,
                    "full_name": item.full_name,
                    "official_email": item.official_email,
                    "organization": item.organization,
                    "job_title": item.job_title,
                    "work_contact": item.work_contact,
                    "requested_role": item.requested_role,
                    "reason": item.reason,
                    "status": item.status,
                    "account_active": bool(
                        item.provisioned_user and item.provisioned_user.is_active
                    ),
                    "submitted_at": item.submitted_at,
                    "decision_at": item.decision_at,
                }
                for item in queryset
            ]
        )


class StaffApplicationDetailView(APIView):
    permission_classes = [IsSuperuser]

    def get(self, request, reference):
        item = StaffApplication.objects.filter(reference=reference).first()
        if not item:
            return Response({"error": "not_found"}, status=status.HTTP_404_NOT_FOUND)
        return Response(
            {
                "reference": item.reference,
                "full_name": item.full_name,
                "official_email": item.official_email,
                "organization": item.organization,
                "job_title": item.job_title,
                "work_contact": item.work_contact,
                "requested_role": item.requested_role,
                "reason": item.reason,
                "status": item.status,
                "submitted_at": item.submitted_at,
                "decision_at": item.decision_at,
            }
        )


class StaffApplicationApproveView(APIView):
    permission_classes = [IsSuperuser]

    def post(self, request, reference):
        serializer = StaffApplicationDecisionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        with transaction.atomic():
            application = (
                StaffApplication.objects.select_for_update()
                .filter(reference=reference)
                .first()
            )
            if not application:
                return Response({"error": "not_found"}, status=status.HTTP_404_NOT_FOUND)
            if application.status == StaffApplication.Status.APPROVED:
                if application.provisioned_user and not application.provisioned_user.is_active:
                    activation_token = secrets.token_urlsafe(32)
                    application.activation_token_hash = token_hash(activation_token)
                    application.activation_expires_at = timezone.now() + timedelta(hours=24)
                    application.save(
                        update_fields=["activation_token_hash", "activation_expires_at"]
                    )
                    AdministrativeAudit.objects.create(
                        action="activation_link_regenerated",
                        actor=request.user,
                        target_type="staff_application",
                        target_id=application.reference,
                        detail={"provisioned_user": application.provisioned_user.username},
                    )
                    return Response(
                        {
                            "reference": application.reference,
                            "status": application.status,
                            "already_approved": True,
                            "activation_token": activation_token,
                            "activation_expires_at": application.activation_expires_at,
                        }
                    )
                return Response(
                    {
                        "reference": application.reference,
                        "status": application.status,
                        "already_approved": True,
                    }
                )
            if application.status == StaffApplication.Status.DENIED:
                return Response(
                    {"error": "denied_application_cannot_be_approved"},
                    status=status.HTTP_409_CONFLICT,
                )

            if application.provisioned_user:
                user = application.provisioned_user
            else:
                User = get_user_model()
                base = application.official_email.split("@")[0].lower()
                base = "".join(char for char in base if char.isalnum() or char in "._-")
                username = base or f"staff-{application.reference.lower()}"
                unique_username = username
                suffix = 1
                while User.objects.filter(username=unique_username).exists():
                    unique_username = f"{username}-{suffix}"
                    suffix += 1
                user = User.objects.create(
                    username=unique_username,
                    email=application.official_email,
                    first_name=application.full_name[:150],
                    is_active=False,
                    is_staff=True,
                    is_superuser=False,
                )
                user.set_unusable_password()
                user.save(update_fields=["password"])
                StaffProfile.objects.create(
                    user=user,
                    role=application.requested_role,
                    application=application,
                )

            activation_token = secrets.token_urlsafe(32)
            application.status = StaffApplication.Status.APPROVED
            application.decided_by = request.user
            application.decision_at = timezone.now()
            application.provisioned_user = user
            application.activation_token_hash = token_hash(activation_token)
            application.activation_expires_at = timezone.now() + timedelta(hours=24)
            application.save()
            AdministrativeAudit.objects.create(
                action="application_approved",
                actor=request.user,
                target_type="staff_application",
                target_id=application.reference,
                detail={"provisioned_user": user.username},
            )
        return Response(
            {
                "reference": application.reference,
                "status": application.status,
                "username": user.username,
                "activation_token": activation_token,
                "activation_expires_at": application.activation_expires_at,
            }
        )


class StaffApplicationDenyView(APIView):
    permission_classes = [IsSuperuser]

    def post(self, request, reference):
        serializer = StaffApplicationDecisionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        application = StaffApplication.objects.filter(reference=reference).first()
        if not application:
            return Response({"error": "not_found"}, status=status.HTTP_404_NOT_FOUND)
        if application.status == StaffApplication.Status.DENIED:
            return Response(
                {"reference": application.reference, "status": application.status, "already_denied": True}
            )
        if application.status == StaffApplication.Status.APPROVED:
            return Response(
                {"error": "approved_application_cannot_be_denied"},
                status=status.HTTP_409_CONFLICT,
            )
        application.status = StaffApplication.Status.DENIED
        application.internal_note = serializer.validated_data.get("internal_reason", "")
        application.decided_by = request.user
        application.decision_at = timezone.now()
        application.save()
        AdministrativeAudit.objects.create(
            action="application_denied",
            actor=request.user,
            target_type="staff_application",
            target_id=application.reference,
            detail={},
        )
        return Response(
            {"reference": application.reference, "status": application.status}
        )


class StaffActivationView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_classes = [ApplicationStatusThrottle]

    def post(self, request):
        reference = str(request.data.get("reference", "")).strip().upper()
        token = str(request.data.get("activation_token", "")).strip()
        password = str(request.data.get("password", ""))
        with transaction.atomic():
            application = (
                StaffApplication.objects.select_for_update()
                .filter(reference=reference)
                .first()
            )
            if (
                not application
                or application.status != StaffApplication.Status.APPROVED
                or not application.provisioned_user
                or not application.activation_token_hash
                or not application.activation_expires_at
                or application.activation_expires_at < timezone.now()
                or not secrets.compare_digest(
                    application.activation_token_hash, token_hash(token)
                )
            ):
                return Response(
                    {"error": "invalid_activation"},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            if len(password) < 10:
                return Response(
                    {"error": "password_too_short"},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            user = application.provisioned_user
            user.set_password(password)
            user.is_active = True
            user.save(update_fields=["password", "is_active"])
            application.activation_token_hash = ""
            application.activation_expires_at = None
            application.save(update_fields=["activation_token_hash", "activation_expires_at"])
            AdministrativeAudit.objects.create(
                action="staff_account_activated",
                actor=user,
                target_type="staff_account",
                target_id=str(user.id),
                detail={"username": user.username},
            )
        return Response({"ok": True, "username": user.username})


class StaffAccountListView(APIView):
    permission_classes = [IsSuperuser]

    def get(self, request):
        search = str(request.query_params.get("search", "")).strip()
        users = get_user_model().objects.filter(is_staff=True).select_related("staff_profile", "staff_application")
        if search:
            users = users.filter(
                Q(username__icontains=search)
                | Q(email__icontains=search)
                | Q(first_name__icontains=search)
            )
        return Response(
            [
                {
                    "id": user.id,
                    "username": user.username,
                    "email": user.email,
                    "is_active": user.is_active,
                    "is_superuser": user.is_superuser,
                    "role": getattr(getattr(user, "staff_profile", None), "role", "superadmin"),
                    "date_joined": user.date_joined,
                }
                for user in users
            ]
        )


class StaffAccountUpdateView(APIView):
    permission_classes = [IsSuperuser]

    def patch(self, request, user_id):
        serializer = StaffAccountUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = get_user_model().objects.filter(id=user_id).first()
        if not user or not user.is_staff:
            return Response({"error": "not_found"}, status=status.HTTP_404_NOT_FOUND)
        if user.is_superuser:
            return Response(
                {"error": "superuser_accounts_are_not_managed_here"},
                status=status.HTTP_403_FORBIDDEN,
            )
        is_active = serializer.validated_data["is_active"]
        if not is_active:
            user.is_active = False
            action = "staff_account_deactivated"
        else:
            user.is_active = True
            action = "staff_account_activated"
        user.save(update_fields=["is_active"])
        role = serializer.validated_data.get("role")
        if role and hasattr(user, "staff_profile"):
            user.staff_profile.role = role
            user.staff_profile.save(update_fields=["role"])
        AdministrativeAudit.objects.create(
            action=action,
            actor=request.user,
            target_type="staff_account",
            target_id=str(user.id),
            detail={"is_active": is_active, "role": role},
        )
        return Response({"id": user.id, "is_active": user.is_active})


class AdministrativeAuditView(APIView):
    permission_classes = [IsSuperuser]

    def get(self, request):
        return Response(
            [
                {
                    "id": item.id,
                    "action": item.action,
                    "actor": item.actor.get_username() if item.actor else "system",
                    "target_type": item.target_type,
                    "target_id": item.target_id,
                    "detail": item.detail,
                    "created_at": item.created_at,
                }
                for item in AdministrativeAudit.objects.select_related("actor")[:200]
            ]
        )


class StaffProfileView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user
        return Response(
            {
                "username": user.get_username(),
                "is_staff": user.is_staff,
                "is_superuser": user.is_superuser,
                "role": "superadmin" if user.is_superuser else getattr(
                    getattr(user, "staff_profile", None), "role", "caseworker"
                ),
                "active": user.is_active,
            }
        )


class StaffInsightsView(APIView):
    permission_classes = [IsAdminUser]

    def get(self, request):
        apply_sla_escalations()
        now = timezone.now()
        open_filter = ~Q(status__in=CLOSED_STATUSES)
        queryset = Complaint.objects.all()

        by_category = {
            row["category"]: row["count"]
            for row in queryset.values("category").annotate(count=Count("id"))
        }
        by_channel = {
            row["channel"]: row["count"]
            for row in queryset.values("channel").annotate(count=Count("id"))
        }
        by_status = {
            row["status"]: row["count"]
            for row in queryset.values("status").annotate(count=Count("id"))
        }
        by_priority = {
            row["priority"]: row["count"]
            for row in queryset.values("priority").annotate(count=Count("id"))
        }
        monthly = [
            {
                "month": row["month"].strftime("%Y-%m"),
                "count": row["count"],
            }
            for row in queryset.annotate(month=TruncMonth("created_at"))
            .values("month")
            .annotate(count=Count("id"))
            .order_by("month")
        ]
        workload = {
            row["assigned_to"]: row["count"]
            for row in queryset.exclude(assigned_to="").values("assigned_to").annotate(count=Count("id"))
        }
        return Response(
            {
                "by_category": by_category,
                "by_channel": by_channel,
                "by_status": by_status,
                "by_priority": by_priority,
                "monthly_submissions": monthly,
                "workload": workload,
                "overdue": queryset.filter(response_due_at__lt=now).exclude(status__in=CLOSED_STATUSES).count(),
                "resolved": queryset.filter(status="resolved").count(),
                "awaiting_acknowledgement": queryset.filter(status="submitted").count(),
                "emergency_trend": {
                    row["month"].strftime("%Y-%m"): row["count"]
                    for row in queryset.filter(priority="emergency")
                    .annotate(month=TruncMonth("created_at"))
                    .values("month")
                    .annotate(count=Count("id"))
                },
            }
        )
