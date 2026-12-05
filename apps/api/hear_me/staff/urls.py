from django.urls import path

from .views import (
    AdministrativeAuditView,
    StaffAccountListView,
    StaffAccountUpdateView,
    StaffActivationView,
    StaffApplicationApproveView,
    StaffApplicationDetailView,
    StaffApplicationDenyView,
    StaffApplicationListView,
    StaffApplicationStatusView,
    StaffApplicationSubmitView,
    StaffProfileView,
    StaffInsightsView,
)

urlpatterns = [
    path("staff/applications", StaffApplicationSubmitView.as_view(), name="api-staff-applications"),
    path("staff/applications/status", StaffApplicationStatusView.as_view(), name="api-staff-applications-status"),
    path("staff/applications/review", StaffApplicationListView.as_view(), name="api-staff-applications-review"),
    path("staff/applications/<str:reference>", StaffApplicationDetailView.as_view(), name="api-staff-application-detail"),
    path("staff/applications/<str:reference>/approve", StaffApplicationApproveView.as_view(), name="api-staff-application-approve"),
    path("staff/applications/<str:reference>/deny", StaffApplicationDenyView.as_view(), name="api-staff-application-deny"),
    path("staff/activate", StaffActivationView.as_view(), name="api-staff-activate"),
    path("staff/accounts", StaffAccountListView.as_view(), name="api-staff-accounts"),
    path("staff/accounts/<int:user_id>", StaffAccountUpdateView.as_view(), name="api-staff-account-update"),
    path("staff/audit", AdministrativeAuditView.as_view(), name="api-staff-audit"),
    path("staff/profile", StaffProfileView.as_view(), name="api-staff-profile"),
    path("staff/insights", StaffInsightsView.as_view(), name="api-staff-insights"),
]
