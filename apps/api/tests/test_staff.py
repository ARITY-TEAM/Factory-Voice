from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.test import TestCase, override_settings
from django.urls import reverse

from hear_me.staff.models import StaffApplication


@override_settings(
    REST_FRAMEWORK={
        "DEFAULT_THROTTLE_RATES": {
            "staff_application": "1000/hour",
            "staff_application_status": "1000/hour",
        }
    }
)
class StaffApplicationApiTests(TestCase):
    def setUp(self):
        cache.clear()
        self.superuser = get_user_model().objects.create_superuser(
            username="admin", email="admin@example.com", password="test-admin-pass"
        )
        self.staff = get_user_model().objects.create_user(
            username="worker",
            email="worker@example.com",
            password="test-worker-pass",
            is_staff=True,
        )

    def submit_application(self):
        return self.client.post(
            reverse("api-staff-applications"),
            {
                "full_name": "Tirsit Example",
                "official_email": "tirsit@example.org",
                "organization": "Example Organization",
                "job_title": "Caseworker",
                "requested_role": "caseworker",
                "reason": "I provide safe workplace support.",
                "work_contact": "+251911000000",
            },
            content_type="application/json",
        )

    def test_application_submission_is_pending_and_status_token_is_required(self):
        response = self.submit_application()
        self.assertEqual(response.status_code, 201)
        data = response.json()
        application = StaffApplication.objects.get(reference=data["reference"])
        self.assertEqual(application.status, "PENDING")
        self.assertFalse(application.provisioned_user)

        lookup = self.client.post(
            reverse("api-staff-applications-status"),
            {
                "reference": data["reference"],
                "status_access_token": data["status_access_token"],
            },
            content_type="application/json",
        )
        self.assertEqual(lookup.status_code, 200)
        self.assertEqual(lookup.json()["status"], "PENDING")

    def test_invalid_status_credentials_do_not_find_application(self):
        response = self.submit_application()
        data = response.json()
        lookup = self.client.post(
            reverse("api-staff-applications-status"),
            {"reference": data["reference"], "status_access_token": "wrong"},
            content_type="application/json",
        )
        self.assertEqual(lookup.status_code, 404)

    def test_staff_cannot_review_or_approve_applications(self):
        submitted = self.submit_application()
        reference = submitted.json()["reference"]
        self.client.force_login(self.staff)
        self.assertEqual(
            self.client.get(reverse("api-staff-applications-review")).status_code,
            403,
        )
        self.assertEqual(
            self.client.post(
                reverse("api-staff-application-approve", kwargs={"reference": reference}),
                {},
                content_type="application/json",
            ).status_code,
            403,
        )

    def test_superuser_approval_provisions_inactive_caseworker_once(self):
        submitted = self.submit_application()
        data = submitted.json()
        self.client.force_login(self.superuser)
        review = self.client.get(reverse("api-staff-applications-review"))
        listed = next(
            item for item in review.json() if item["reference"] == data["reference"]
        )
        self.assertEqual(listed["official_email"], "tirsit@example.org")
        self.assertIn("workplace support", listed["reason"])
        self.assertFalse(listed["account_active"])
        response = self.client.post(
            reverse("api-staff-application-approve", kwargs={"reference": data["reference"]}),
            {},
            content_type="application/json",
        )
        self.assertEqual(response.status_code, 200)
        application = StaffApplication.objects.get(reference=data["reference"])
        user = application.provisioned_user
        self.assertTrue(user.is_staff)
        self.assertFalse(user.is_superuser)
        self.assertFalse(user.is_active)

        repeated = self.client.post(
            reverse("api-staff-application-approve", kwargs={"reference": data["reference"]}),
            {},
            content_type="application/json",
        )
        self.assertTrue(repeated.json()["already_approved"])
        self.assertTrue(repeated.json()["activation_token"])
        self.assertEqual(get_user_model().objects.filter(email="tirsit@example.org").count(), 1)

    def test_activation_requires_valid_token_and_password_length(self):
        submitted = self.submit_application()
        data = submitted.json()
        self.client.force_login(self.superuser)
        approved = self.client.post(
            reverse("api-staff-application-approve", kwargs={"reference": data["reference"]}),
            {},
            content_type="application/json",
        )
        activation = approved.json()
        response = self.client.post(
            reverse("api-staff-activate"),
            {
                "reference": data["reference"],
                "activation_token": activation["activation_token"],
                "password": "short",
            },
            content_type="application/json",
        )
        self.assertEqual(response.status_code, 400)

        response = self.client.post(
            reverse("api-staff-activate"),
            {
                "reference": data["reference"],
                "activation_token": activation["activation_token"],
                "password": "secure-staff-password",
            },
            content_type="application/json",
        )
        self.assertEqual(response.status_code, 200)
        application = StaffApplication.objects.get(reference=data["reference"])
        application.provisioned_user.refresh_from_db()
        self.assertTrue(application.provisioned_user.is_active)
        review = self.client.get(reverse("api-staff-applications-review"))
        listed = next(
            item for item in review.json() if item["reference"] == data["reference"]
        )
        self.assertTrue(listed["account_active"])
        self.client.logout()
        login = self.client.post(
            reverse("api-auth-login"),
            {
                "username": application.provisioned_user.username,
                "password": "secure-staff-password",
            },
            content_type="application/json",
        )
        self.assertEqual(login.status_code, 200)
        self.assertTrue(login.json()["is_staff"])
        reused_token = self.client.post(
            reverse("api-staff-activate"),
            {
                "reference": data["reference"],
                "activation_token": activation["activation_token"],
                "password": "another-secure-password",
            },
            content_type="application/json",
        )
        self.assertEqual(reused_token.status_code, 400)

    def test_denial_does_not_create_account(self):
        submitted = self.submit_application()
        data = submitted.json()
        self.client.force_login(self.superuser)
        response = self.client.post(
            reverse("api-staff-application-deny", kwargs={"reference": data["reference"]}),
            {"internal_reason": "Role requirements not met"},
            content_type="application/json",
        )
        self.assertEqual(response.status_code, 200)
        application = StaffApplication.objects.get(reference=data["reference"])
        self.assertEqual(application.status, "DENIED")
        self.assertFalse(application.provisioned_user)
