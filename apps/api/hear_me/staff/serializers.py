from django.contrib.auth import get_user_model
from rest_framework import serializers

from .models import StaffApplication


class StaffApplicationSubmitSerializer(serializers.Serializer):
    full_name = serializers.CharField(max_length=200)
    official_email = serializers.EmailField(max_length=254)
    organization = serializers.CharField(max_length=200)
    job_title = serializers.CharField(max_length=200)
    requested_role = serializers.ChoiceField(
        choices=(("caseworker", "Caseworker"),)
    )
    reason = serializers.CharField(max_length=2000)
    work_contact = serializers.CharField(
        required=False, allow_blank=True, max_length=120
    )

    def validate(self, attrs):
        for field in ("full_name", "organization", "job_title", "reason"):
            attrs[field] = attrs[field].strip()
            if not attrs[field]:
                raise serializers.ValidationError({field: "This field is required."})
        attrs["official_email"] = attrs["official_email"].strip().lower()
        return attrs


class StaffApplicationDecisionSerializer(serializers.Serializer):
    internal_reason = serializers.CharField(
        required=False, allow_blank=True, max_length=1000
    )


class StaffAccountUpdateSerializer(serializers.Serializer):
    is_active = serializers.BooleanField()
    role = serializers.ChoiceField(
        choices=(("caseworker", "Caseworker"),), required=False
    )
