from django.urls import path

from .views import (
    StaffApplicationStatusView,
    StaffApplicationSubmitView,
)

urlpatterns = [
    path("staff/applications", StaffApplicationSubmitView.as_view(), name="api-staff-applications"),
    path("staff/applications/status", StaffApplicationStatusView.as_view(), name="api-staff-applications-status"),
]
