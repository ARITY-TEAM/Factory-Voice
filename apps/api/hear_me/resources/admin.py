from django.contrib import admin

from .models import Resource


@admin.register(Resource)
class ResourceAdmin(admin.ModelAdmin):
    list_display = (
        "name",
        "category",
        "region",
        "verification_status",
        "last_verified",
        "is_active",
    )
    list_filter = ("category", "verification_status", "is_active")
    search_fields = ("name", "region", "service_coverage")
