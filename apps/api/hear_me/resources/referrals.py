from .models import CaseReferral, Resource
from hear_me.categories import CATEGORY_LABELS


CASE_SUPPORT_CATEGORIES = {
    "sexual_harassment": (
        "protection_services",
        "psychosocial_support",
        "legal_assistance",
    ),
    "verbal_harassment": (
        "psychosocial_support",
        "worker_rights_exploitation_support",
        "legal_assistance",
    ),
    "threats": (
        "immediate_safety",
        "protection_services",
        "legal_assistance",
    ),
    "unfair_treatment": (
        "worker_rights_exploitation_support",
        "legal_assistance",
    ),
    "unsafe_conditions": (
        "immediate_safety",
        "medical_care",
        "worker_rights_exploitation_support",
    ),
    "other": ("other",),
}


def categories_for_case(complaint):
    categories = list(CASE_SUPPORT_CATEGORIES.get(complaint.category, ("other",)))
    if complaint.immediate_danger:
        categories = [
            "immediate_safety",
            "medical_care",
            *[category for category in categories if category not in ("immediate_safety", "medical_care")],
        ]
    return categories


def serialize_resource(resource):
    return {
        "id": resource.id,
        "name": resource.name,
        "category": resource.category,
        "category_display": CATEGORY_LABELS.get(resource.category, resource.category),
        "region": resource.region,
        "service_coverage": resource.service_coverage,
        "contact_method": resource.contact_method,
        "eligibility": resource.eligibility,
        "operating_hours": resource.operating_hours,
        "last_verified": resource.last_verified,
        "source": resource.source,
    }


def verified_resources_for_case(complaint):
    return Resource.objects.filter(
        is_active=True,
        verification_status="verified",
        category__in=categories_for_case(complaint),
    ).order_by("category", "name")


def serialize_published_referrals(complaint):
    referrals = CaseReferral.objects.filter(
        complaint=complaint,
        resource__is_active=True,
        resource__verification_status="verified",
    ).select_related("resource")
    return [serialize_resource(referral.resource) for referral in referrals]
