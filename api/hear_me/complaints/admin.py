from django.contrib import admin

from .models import CaseUpdate, Complaint


class CaseUpdateInline(admin.TabularInline):
    model = CaseUpdate
    extra = 0
    can_delete = False
    readonly_fields = ("status", "note", "actor", "created_at")


@admin.register(Complaint)
class ComplaintAdmin(admin.ModelAdmin):
    list_display = (
        "case_code",
        "category",
        "channel",
        "status",
        "priority",
        "escalated",
        "report_count",
        "created_at",
    )
    list_filter = ("channel", "status", "priority", "escalated")
    search_fields = ("case_code",)
    readonly_fields = (
        "case_code",
        "pin_hash",
        "phone_hmac",
        "source_session",
        "created_at",
        "updated_at",
        "response_due_at",
    )
    inlines = [CaseUpdateInline]
