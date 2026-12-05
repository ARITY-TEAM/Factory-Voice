import re

from rest_framework import serializers

from .categories import COMPLAINT_CATEGORY_CHOICES
from .models import (
    CHANNEL_CHOICES,
    CONTACT_METHOD_CHOICES,
    IDENTITY_CHOICES,
    PRIORITY_CHOICES,
    STATUS_CHOICES,
    CaseUpdate,
    Complaint,
)
from .privacy import normalize_phone

PHONE_PATTERN = re.compile(r"^\+?[0-9]{7,15}$")
PHONE_SEPARATORS = re.compile(r"[\s().-]+")

PUBLIC_CHANNEL_CHOICES = tuple(
    (value, label)
    for value, label in CHANNEL_CHOICES
    if value in ("web", "missed_call")
)


class ComplaintCreateSerializer(serializers.Serializer):
    channel = serializers.ChoiceField(
        choices=PUBLIC_CHANNEL_CHOICES, required=False, default="web"
    )
    category = serializers.ChoiceField(choices=COMPLAINT_CATEGORY_CHOICES)
    description = serializers.CharField(
        required=False, allow_blank=True, default="", max_length=2000
    )
    identity = serializers.ChoiceField(
        choices=IDENTITY_CHOICES, required=False, default="anonymous"
    )
    contact_method = serializers.ChoiceField(
        choices=CONTACT_METHOD_CHOICES, required=False, default="none"
    )
    safe_contact = serializers.CharField(
        required=False, allow_blank=True, default="", max_length=120
    )
    immediate_danger = serializers.BooleanField(required=False, default=False)
    language = serializers.ChoiceField(
        choices=("en", "am"), required=False, default="en"
    )

    def validate(self, attrs):
        identity = attrs.get("identity", "anonymous")
        contact_method = attrs.get("contact_method", "none")
        safe_contact = (attrs.get("safe_contact") or "").strip()

        if identity == "anonymous":
            if contact_method != "none":
                raise serializers.ValidationError(
                    {
                        "contact_method": (
                            "Anonymous reports cannot request direct follow-up. "
                            "Choose confidential follow-up to share contact details."
                        )
                    }
                )
            attrs["safe_contact"] = ""
        elif contact_method in ("sms", "call"):
            if not safe_contact:
                raise serializers.ValidationError(
                    {"safe_contact": "Provide a safe contact number."}
                )
            compact = PHONE_SEPARATORS.sub("", safe_contact)
            if not PHONE_PATTERN.fullmatch(compact):
                raise serializers.ValidationError(
                    {"safe_contact": "Enter a valid phone number."}
                )
            attrs["safe_contact"] = normalize_phone(compact)
        else:
            attrs["safe_contact"] = ""

        attrs["description"] = (attrs.get("description") or "").strip()
        return attrs


class ComplaintStatusSerializer(serializers.ModelSerializer):
    category_display = serializers.CharField(
        source="get_category_display", read_only=True
    )
    status_display = serializers.CharField(source="get_status_display", read_only=True)
    priority_display = serializers.CharField(
        source="get_priority_display", read_only=True
    )

    class Meta:
        model = Complaint
        fields = (
            "case_code",
            "category",
            "category_display",
            "immediate_danger",
            "staff_recommendation",
            "status",
            "status_display",
            "priority",
            "priority_display",
            "escalated",
            "report_count",
            "created_at",
            "updated_at",
        )


class CaseUpdateSerializer(serializers.ModelSerializer):
    status_display = serializers.CharField(source="get_status_display", read_only=True)
    note_category_display = serializers.CharField(
        source="get_note_category_display", read_only=True
    )

    class Meta:
        model = CaseUpdate
        fields = (
            "status",
            "status_display",
            "note",
            "note_category",
            "note_category_display",
            "actor",
            "created_at",
        )


class AdminComplaintListSerializer(serializers.ModelSerializer):
    category_display = serializers.CharField(
        source="get_category_display", read_only=True
    )
    channel_display = serializers.CharField(
        source="get_channel_display", read_only=True
    )
    identity_display = serializers.CharField(
        source="get_identity_display", read_only=True
    )
    contact_method_display = serializers.CharField(
        source="get_contact_method_display", read_only=True
    )
    status_display = serializers.CharField(source="get_status_display", read_only=True)
    priority_display = serializers.CharField(
        source="get_priority_display", read_only=True
    )
    is_overdue = serializers.BooleanField(read_only=True)

    class Meta:
        model = Complaint
        fields = (
            "id",
            "case_code",
            "category",
            "category_display",
            "channel",
            "channel_display",
            "identity",
            "identity_display",
            "contact_method",
            "contact_method_display",
            "immediate_danger",
            "priority",
            "priority_display",
            "status",
            "status_display",
            "assigned_to",
            "escalated",
            "is_overdue",
            "response_due_at",
            "report_count",
            "created_at",
            "updated_at",
        )


class AdminComplaintSerializer(AdminComplaintListSerializer):
    updates = CaseUpdateSerializer(many=True, read_only=True)

    class Meta(AdminComplaintListSerializer.Meta):
        fields = AdminComplaintListSerializer.Meta.fields + (
            "description",
            "safe_contact",
            "staff_recommendation",
            "updates",
        )


class AdminCaseUpdateSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=STATUS_CHOICES, required=False)
    priority = serializers.ChoiceField(choices=PRIORITY_CHOICES, required=False)
    assigned_to = serializers.CharField(
        required=False, allow_blank=True, max_length=120
    )
    escalated = serializers.BooleanField(required=False)
    note = serializers.CharField(
        required=False, allow_blank=True, default="", max_length=1000
    )
    note_category = serializers.ChoiceField(
        choices=(
            ("follow_up", "Follow-up action"),
            ("contact_attempt", "Contact attempt"),
            ("investigation", "Investigation update"),
            ("safety", "Safety concern"),
            ("general", "General case note"),
        ),
        required=False,
        default="general",
    )


class SupportReferralPublishSerializer(serializers.Serializer):
    recommendation_text = serializers.CharField(
        required=False, allow_blank=True, max_length=4000
    )
    resource_ids = serializers.ListField(
        required=False,
        child=serializers.IntegerField(min_value=1),
        allow_empty=True,
        max_length=5,
    )

    def validate_resource_ids(self, resource_ids):
        if len(resource_ids) != len(set(resource_ids)):
            raise serializers.ValidationError("Each support resource may be selected once.")
        return resource_ids
