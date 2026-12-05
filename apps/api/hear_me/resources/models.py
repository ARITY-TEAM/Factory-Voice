from django.db import models
from django.conf import settings

from hear_me.categories import CATEGORY_CHOICES

VERIFICATION_STATUS_CHOICES = (
    ("verified", "Verified"),
    ("needs_verification", "Needs verification"),
    ("demo_only", "Demo only"),
    ("disabled", "Disabled"),
)


class Resource(models.Model):
    name = models.CharField(max_length=200)
    category = models.CharField(max_length=64, choices=CATEGORY_CHOICES)
    region = models.CharField(max_length=120, blank=True, default="")
    service_coverage = models.TextField(blank=True, default="")
    contact_method = models.TextField()
    eligibility = models.TextField(blank=True, default="")
    operating_hours = models.CharField(
        max_length=120, blank=True, default="Not verified"
    )
    verification_status = models.CharField(
        max_length=32,
        choices=VERIFICATION_STATUS_CHOICES,
        default="demo_only",
    )
    last_verified = models.DateField(null=True, blank=True)
    source = models.TextField(blank=True, default="")
    is_active = models.BooleanField(default=True)

    def __str__(self):
        return self.name


class CaseReferral(models.Model):
    complaint = models.ForeignKey(
        "complaints.Complaint",
        related_name="support_referrals",
        on_delete=models.CASCADE,
    )
    resource = models.ForeignKey(
        Resource,
        related_name="case_referrals",
        on_delete=models.PROTECT,
    )
    reviewed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        related_name="published_case_referrals",
        on_delete=models.PROTECT,
    )
    published_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["resource__name"]
        constraints = [
            models.UniqueConstraint(
                fields=["complaint", "resource"],
                name="unique_complaint_support_referral",
            )
        ]

    def __str__(self):
        return f"{self.complaint.case_code}: {self.resource.name}"
