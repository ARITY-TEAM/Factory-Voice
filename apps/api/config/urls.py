from django.contrib import admin
from django.urls import include, path

from hear_me.ai.views import AnalyzeSupportView
from hear_me.resources.views import ResourceListView

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/", include("hear_me.core.urls")),
    path("api/", include("hear_me.complaints.urls")),
    path("api/", include("hear_me.staff.urls")),
    path("api/ai/", include("hear_me.ai.urls")),
    path("api/resources", ResourceListView.as_view(), name="api-resources"),
    path(
        "api/analyze-support",
        AnalyzeSupportView.as_view(),
        name="api-analyze-support",
    ),
]
