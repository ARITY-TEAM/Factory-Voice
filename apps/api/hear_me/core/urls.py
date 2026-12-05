from django.urls import path

from .views import categories, health

urlpatterns = [
    path("health", health, name="api-health"),
    path("categories", categories, name="api-categories"),
]
