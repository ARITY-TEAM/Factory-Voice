from django.contrib import admin

from .models import AdministrativeAudit, StaffApplication, StaffProfile


@admin.register(StaffApplication)
class StaffApplicationAdmin(admin.ModelAdmin):
    list_display = ("reference", "full_name", "official_email", "status", "submitted_at")
    list_filter = ("status", "requested_role")
    search_fields = ("reference", "full_name", "official_email", "organization")
    readonly_fields = ("status_token_hash", "activation_token_hash", "submitted_at")


@admin.register(StaffProfile)
class StaffProfileAdmin(admin.ModelAdmin):
    list_display = ("user", "role", "created_at")
    list_filter = ("role",)


@admin.register(AdministrativeAudit)
class AdministrativeAuditAdmin(admin.ModelAdmin):
    list_display = ("action", "actor", "target_type", "target_id", "created_at")
    list_filter = ("action", "target_type")
