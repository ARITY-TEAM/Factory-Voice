from django.urls import path

from .views import (
    AdminComplaintDetailView,
    AdminCaseSupportReferralView,
    AdminComplaintListView,
    AdminStaffListView,
    AdminComplaintSummaryView,
    AuthCsrfView,
    AuthLoginView,
    AuthLogoutView,
    AuthMeView,
    ComplaintCategoriesView,
    ComplaintCreateView,
    ComplaintLookupView,
    UssdView,
)

urlpatterns = [
    path("auth/csrf", AuthCsrfView.as_view(), name="api-auth-csrf"),
    path("auth/login", AuthLoginView.as_view(), name="api-auth-login"),
    path("auth/me", AuthMeView.as_view(), name="api-auth-me"),
    path("auth/logout", AuthLogoutView.as_view(), name="api-auth-logout"),
    path("complaints", ComplaintCreateView.as_view(), name="api-complaints"),
    path(
        "complaints/lookup",
        ComplaintLookupView.as_view(),
        name="api-complaints-lookup",
    ),
    path(
        "complaints/categories",
        ComplaintCategoriesView.as_view(),
        name="api-complaint-categories",
    ),
    path(
        "admin/complaints",
        AdminComplaintListView.as_view(),
        name="api-admin-complaints",
    ),
    path(
        "admin/complaints/summary",
        AdminComplaintSummaryView.as_view(),
        name="api-admin-complaint-summary",
    ),
    path(
        "admin/staff",
        AdminStaffListView.as_view(),
        name="api-admin-staff",
    ),
    path(
        "admin/complaints/<str:case_code>",
        AdminComplaintDetailView.as_view(),
        name="api-admin-complaint-detail",
    ),
    path(
        "admin/complaints/<str:case_code>/support-recommendations",
        AdminCaseSupportReferralView.as_view(),
        name="api-admin-complaint-support-recommendations",
    ),
    path("ussd", UssdView.as_view(), name="api-ussd"),
]
