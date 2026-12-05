from django.urls import path

from .views import (
    StaffApplicationDetailView,
    StaffApplicationListView,
    StaffApplicationStatusView,
    StaffApplicationSubmitView,
)

urlpatterns = [
    path("staff/applications", StaffApplicationSubmitView.as_view(), name="api-staff-applications"),
    path("staff/applications/status", StaffApplicationStatusView.as_view(), name="api-staff-applications-status"),
    path("staff/applications/review", StaffApplicationListView.as_view(), name="api-staff-applications-review"),
    path("staff/applications/<str:reference>", StaffApplicationDetailView.as_view(), name="api-staff-application-detail"),
]
