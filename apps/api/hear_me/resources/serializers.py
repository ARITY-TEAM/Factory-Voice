from rest_framework import serializers

from .models import Resource


class ResourceSerializer(serializers.ModelSerializer):
    class Meta:
        model = Resource
        fields = (
            "id",
            "name",
            "category",
            "region",
            "service_coverage",
            "contact_method",
            "eligibility",
            "operating_hours",
            "verification_status",
            "last_verified",
            "source",
            "is_active",
        )
