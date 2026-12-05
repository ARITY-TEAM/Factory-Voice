import hashlib
import secrets
import uuid

from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle
from rest_framework.views import APIView

from .models import AdministrativeAudit, StaffApplication
from .serializers import StaffApplicationSubmitSerializer


def token_hash(token):
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


class ApplicationThrottle(AnonRateThrottle):
    scope = "staff_application"


class ApplicationStatusThrottle(AnonRateThrottle):
    scope = "staff_application_status"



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

