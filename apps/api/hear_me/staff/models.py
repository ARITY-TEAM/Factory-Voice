import uuid

from django.conf import settings
from django.db import models


class StaffApplication(models.Model):
    class Status(models.TextChoices):
        PENDING = "PENDING", "Pending"
        APPROVED = "APPROVED", "Approved"
        DENIED = "DENIED", "Denied"

    class Role(models.TextChoices):
        CASEWORKER = "caseworker", "Caseworker"

    reference = models.CharField(max_length=24, unique=True)
    full_name = models.CharField(max_length=200)
    official_email = models.EmailField(max_length=254)
    organization = models.CharField(max_length=200)
    job_title = models.CharField(max_length=200)
    requested_role = models.CharField(
        max_length=20, choices=Role.choices, default=Role.CASEWORKER
    )
    reason = models.TextField(max_length=2000)
    work_contact = models.CharField(max_length=120, blank=True, default="")
    status = models.CharField(
        max_length=10, choices=Status.choices, default=Status.PENDING
    )
    status_token_hash = models.CharField(max_length=64)
    internal_note = models.TextField(blank=True, default="")
    submitted_at = models.DateTimeField(auto_now_add=True)
    decision_at = models.DateTimeField(null=True, blank=True)
    decided_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.PROTECT,
        related_name="staff_application_decisions",
    )
    provisioned_user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.PROTECT,
        related_name="staff_application",
    )
    activation_token_hash = models.CharField(max_length=64, blank=True, default="")
    activation_expires_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-submitted_at"]
        indexes = [
            models.Index(fields=["status", "-submitted_at"]),
            models.Index(fields=["official_email"]),
        ]


class StaffProfile(models.Model):
    class Role(models.TextChoices):
        CASEWORKER = "caseworker", "Caseworker"

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="staff_profile",
    )
    role = models.CharField(
        max_length=20, choices=Role.choices, default=Role.CASEWORKER
    )
    application = models.OneToOneField(
        StaffApplication,
        on_delete=models.PROTECT,
        related_name="staff_profile",
    )
    created_at = models.DateTimeField(auto_now_add=True)


class AdministrativeAudit(models.Model):
    action = models.CharField(max_length=50)
    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="administrative_audit_events",
    )
    target_type = models.CharField(max_length=50)
    target_id = models.CharField(max_length=64)
    detail = models.JSONField(default=dict)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
