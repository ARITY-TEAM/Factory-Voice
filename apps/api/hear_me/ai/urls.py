from django.urls import path

from .views import (
    AiStatusView,
    AudioTranscribeView,
    ScenarioAnalyzeView,
    TranslateView,
)

urlpatterns = [
    path("status", AiStatusView.as_view(), name="api-ai-status"),
    path("transcribe", AudioTranscribeView.as_view(), name="api-ai-transcribe"),
    path("translate", TranslateView.as_view(), name="api-ai-translate"),
    path("analyze", ScenarioAnalyzeView.as_view(), name="api-ai-analyze"),
]
