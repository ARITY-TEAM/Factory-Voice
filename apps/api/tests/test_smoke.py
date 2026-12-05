from django.test import TestCase, override_settings
from django.urls import reverse


@override_settings(AI_PROVIDER="mock")
class ApiSmokeTests(TestCase):
    def test_health(self):
        response = self.client.get(reverse("api-health"))
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {"status": "ok"})

    def test_categories(self):
        response = self.client.get(reverse("api-categories"))
        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.json()["categories"]), 12)

    def test_resources_are_public(self):
        response = self.client.get(reverse("api-resources"))
        self.assertEqual(response.status_code, 200)

    def test_analyze_support_medical(self):
        response = self.client.post(
            reverse("api-analyze-support"),
            {
                "language": "en",
                "description": "I was hurt and need a doctor.",
                "consent_to_ai_processing": True,
            },
            content_type="application/json",
        )
        self.assertEqual(response.status_code, 200)
        self.assertIn("medical_care", response.json()["support_needs"])

    def test_analyze_support_irrelevant(self):
        response = self.client.post(
            reverse("api-analyze-support"),
            {
                "language": "en",
                "description": "How do I make injera?",
                "consent_to_ai_processing": True,
            },
            content_type="application/json",
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["support_needs"], [])

    def test_analyze_support_requires_consent(self):
        response = self.client.post(
            reverse("api-analyze-support"),
            {
                "language": "en",
                "description": "I need a doctor.",
                "consent_to_ai_processing": False,
            },
            content_type="application/json",
        )
        self.assertEqual(response.status_code, 400)
