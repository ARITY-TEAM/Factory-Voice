from django.urls import path

from .views import (
    StaffActivationView,
    StaffApplicationApproveView,
    StaffApplicationDetailView,
    StaffApplicationDenyView,
    StaffApplicationListView,
    StaffApplicationStatusView,
    StaffApplicationSubmitView,
)

urlpatterns = [
    path("staff/applications", StaffApplicationSubmitView.as_view(), name="api-staff-applications"),
    path("staff/applications/status", StaffApplicationStatusView.as_view(), name="api-staff-applications-status"),
    path("staff/applications/review", StaffApplicationListView.as_view(), name="api-staff-applications-review"),
    path("staff/applications/<str:reference>", StaffApplicationDetailView.as_view(), name="api-staff-application-detail"),
    path("staff/applications/<str:reference>/approve", StaffApplicationApproveView.as_view(), name="api-staff-application-approve"),
    path("staff/applications/<str:reference>/deny", StaffApplicationDenyView.as_view(), name="api-staff-application-deny"),
    path("staff/activate", StaffActivationView.as_view(), name="api-staff-activate"),
]
