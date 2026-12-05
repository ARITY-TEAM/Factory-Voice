import re
from datetime import timedelta

from django.contrib.auth import get_user_model
from django.test import Client, TestCase
from django.urls import reverse
from django.utils import timezone

from hear_me.complaints.models import Complaint
from hear_me.complaints.services import apply_sla_escalations, create_complaint
from hear_me.resources.models import Resource
from hear_me.staff.models import AdministrativeAudit


def created_case_from_reply(reply):
    match = re.search(r"(\d{8})", reply)
    if not match:
        raise AssertionError(f"No case code in reply: {reply!r}")
    return match.group(1)


class ComplaintApiTests(TestCase):
    def test_create_anonymous_web_report(self):
        response = self.client.post(
            reverse("api-complaints"),
            {
                "category": "sexual_harassment",
                "description": "A supervisor behaved inappropriately.",
                "identity": "anonymous",
                "contact_method": "none",
            },
            content_type="application/json",
        )
        self.assertEqual(response.status_code, 201)
        data = response.json()
        self.assertEqual(len(data["case_code"]), 8)
        self.assertEqual(len(data["pin"]), 4)
        self.assertEqual(data["priority"], "serious")
        self.assertEqual(data["channel"], "web")

        complaint = Complaint.objects.get(case_code=data["case_code"])
        self.assertEqual(complaint.identity, "anonymous")
        self.assertEqual(complaint.contact_method, "none")
        self.assertEqual(complaint.description, "A supervisor behaved inappropriately.")
        self.assertTrue(complaint.pin_hash)
        self.assertNotEqual(complaint.pin_hash, data["pin"])

    def test_create_voicemail_report_uses_missed_call_channel(self):
        response = self.client.post(
            reverse("api-complaints"),
            {
                "channel": "missed_call",
                "category": "unsafe_conditions",
                "description": "There are missing machine guards on the floor.",
                "identity": "anonymous",
                "contact_method": "none",
            },
            content_type="application/json",
        )
        self.assertEqual(response.status_code, 201)
        data = response.json()
        self.assertEqual(data["channel"], "missed_call")

        complaint = Complaint.objects.get(case_code=data["case_code"])
        self.assertEqual(complaint.channel, "missed_call")

    def test_immediate_danger_is_emergency_and_escalated(self):
        response = self.client.post(
            reverse("api-complaints"),
            {
                "category": "threats",
                "immediate_danger": True,
            },
            content_type="application/json",
        )
        self.assertEqual(response.status_code, 201)
        data = response.json()
        self.assertEqual(data["priority"], "emergency")

        complaint = Complaint.objects.get(case_code=data["case_code"])
        self.assertTrue(complaint.escalated)
        self.assertLessEqual(
            complaint.response_due_at, timezone.now() + timedelta(hours=4)
        )

    def test_confidential_contact_requires_safe_number(self):
        response = self.client.post(
            reverse("api-complaints"),
            {
                "category": "verbal_harassment",
                "identity": "confidential",
                "contact_method": "sms",
            },
            content_type="application/json",
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn("safe_contact", response.json())

    def test_confidential_web_contact_is_stored_for_follow_up(self):
        response = self.client.post(
            reverse("api-complaints"),
            {
                "category": "verbal_harassment",
                "identity": "confidential",
                "contact_method": "sms",
                "safe_contact": "+251911000000",
            },
            content_type="application/json",
        )
        self.assertEqual(response.status_code, 201)
        complaint = Complaint.objects.get(case_code=response.json()["case_code"])
        self.assertEqual(complaint.identity, "confidential")
        self.assertEqual(complaint.safe_contact, "+251911000000")

    def test_anonymous_reports_do_not_store_safe_contact(self):
        response = self.client.post(
            reverse("api-complaints"),
            {
                "category": "verbal_harassment",
                "identity": "anonymous",
                "contact_method": "none",
                "safe_contact": "+251911000000",
            },
            content_type="application/json",
        )
        self.assertEqual(response.status_code, 201)
        complaint = Complaint.objects.get(case_code=response.json()["case_code"])
        self.assertEqual(complaint.safe_contact, "")
        self.assertEqual(complaint.phone_hmac, "")

    def test_anonymous_report_rejects_direct_contact(self):
        response = self.client.post(
            reverse("api-complaints"),
            {
                "category": "verbal_harassment",
                "identity": "anonymous",
                "contact_method": "sms",
                "safe_contact": "+251911000000",
            },
            content_type="application/json",
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn("contact_method", response.json())

    def test_confidential_web_report_hashes_and_normalizes_phone(self):
        response = self.client.post(
            reverse("api-complaints"),
            {
                "category": "verbal_harassment",
                "identity": "confidential",
                "contact_method": "sms",
                "safe_contact": "+251 911 000 000",
            },
            content_type="application/json",
        )
        self.assertEqual(response.status_code, 201)
        complaint = Complaint.objects.get(case_code=response.json()["case_code"])
        self.assertEqual(complaint.safe_contact, "+251911000000")
        self.assertEqual(len(complaint.phone_hmac), 64)
        self.assertNotIn("911000000", complaint.phone_hmac)

    def test_invalid_safe_contact_is_rejected(self):
        response = self.client.post(
            reverse("api-complaints"),
            {
                "category": "verbal_harassment",
                "identity": "confidential",
                "contact_method": "sms",
                "safe_contact": "12",
            },
            content_type="application/json",
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn("safe_contact", response.json())

    def test_lookup_with_correct_pin(self):
        complaint, pin = create_complaint(category="verbal_harassment")
        response = self.client.post(
            reverse("api-complaints-lookup"),
            {"case_code": complaint.case_code, "pin": pin},
            content_type="application/json",
        )
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertEqual(data["case_code"], complaint.case_code)
        self.assertEqual(data["status"], "submitted")
        self.assertTrue(data["message"])

    def test_lookup_rejects_wrong_pin(self):
        complaint, _pin = create_complaint(category="verbal_harassment")
        response = self.client.post(
            reverse("api-complaints-lookup"),
            {"case_code": complaint.case_code, "pin": "0000"},
            content_type="application/json",
        )
        self.assertEqual(response.status_code, 404)
        self.assertEqual(response.json(), {"error": "not_found"})

    def test_complaint_categories(self):
        response = self.client.get(reverse("api-complaint-categories"))
        self.assertEqual(response.status_code, 200)
        categories = response.json()["categories"]
        self.assertEqual(len(categories), 6)
        self.assertIn(
            {"id": "sexual_harassment", "display_name": "Sexual harassment"},
            categories,
        )


class AdminComplaintApiTests(TestCase):
    def setUp(self):
        self.staff = get_user_model().objects.create_user(
            username="case-worker", password="test-pass", is_staff=True
        )
        self.worker = get_user_model().objects.create_user(
            username="worker-1", password="test-pass", is_staff=True
        )
        self.complaint, self.pin = create_complaint(category="unsafe_conditions")

    def test_non_staff_login_and_logout(self):
        non_staff = get_user_model().objects.create_user(
            username="reporter", password="test-pass", is_staff=False
        )
        response = self.client.post(
            reverse("api-auth-login"),
            {"username": "reporter", "password": "test-pass"},
            content_type="application/json",
        )
        self.assertEqual(response.status_code, 403)

        self.client.force_login(self.staff)
        csrf = self.client.get(reverse("api-auth-csrf")).json()["csrfToken"]
        response = self.client.post(
            reverse("api-auth-logout"),
            {},
            content_type="application/json",
            HTTP_X_CSRFTOKEN=csrf,
        )
        self.assertEqual(response.status_code, 200)
        self.assertFalse(
            self.client.get(reverse("api-auth-me")).json()["authenticated"]
        )

    def test_auth_me_reports_anonymous_session_without_rejection(self):
        response = self.client.get(reverse("api-auth-me"))
        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response.json(),
            {
                "authenticated": False,
                "username": "",
                "is_staff": False,
                "is_superuser": False,
            },
        )

    def test_staff_session_csrf_endpoint_allows_frontend_credentials(self):
        for origin in (
            "http://localhost:5173",
            "http://127.0.0.1:5173",
            "http://localhost:5174",
            "http://127.0.0.1:5174",
        ):
            with self.subTest(origin=origin):
                response = self.client.get(
                    reverse("api-auth-csrf"),
                    HTTP_ORIGIN=origin,
                )
                self.assertEqual(response.status_code, 200)
                self.assertEqual(
                    response["Access-Control-Allow-Origin"], origin
                )
                self.assertEqual(
                    response["Access-Control-Allow-Credentials"], "true"
                )

    def test_staff_session_login_and_me(self):
        client = Client(enforce_csrf_checks=True)
        denied = client.post(
            reverse("api-auth-login"),
            {"username": "case-worker", "password": "test-pass"},
            content_type="application/json",
            HTTP_ORIGIN="http://localhost:5173",
        )
        self.assertEqual(denied.status_code, 403)

        csrf = client.get(reverse("api-auth-csrf"))
        token = csrf.json()["csrfToken"]
        response = client.post(
            reverse("api-auth-login"),
            {"username": "case-worker", "password": "test-pass"},
            content_type="application/json",
            HTTP_X_CSRFTOKEN=token,
            HTTP_ORIGIN="http://localhost:5173",
        )
        self.assertEqual(response.status_code, 200)
        response = client.get(reverse("api-auth-me"))
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["username"], "case-worker")

    def test_verified_support_recommendations_can_be_published_to_tracking(self):
        resource = Resource.objects.create(
            name="Verified Safety Center",
            category="immediate_safety",
            region="Addis Ababa",
            service_coverage="Factory worker support",
            contact_method="Call the verified support line",
            verification_status="verified",
            is_active=True,
        )
        unverified = Resource.objects.create(
            name="Unverified Center",
            category="immediate_safety",
            contact_method="Unknown",
            verification_status="needs_verification",
            is_active=True,
        )

        self.client.force_login(self.staff)
        detail = self.client.get(
            reverse("api-admin-complaint-detail", kwargs={"case_code": self.complaint.case_code})
        )
        self.assertEqual(detail.status_code, 200)
        suggested_ids = [item["id"] for item in detail.json()["suggested_support_resources"]]
        self.assertIn(resource.id, suggested_ids)
        self.assertNotIn(unverified.id, suggested_ids)

        csrf = self.client.get(reverse("api-auth-csrf")).json()["csrfToken"]
        publish = self.client.put(
            reverse(
                "api-admin-complaint-support-recommendations",
                kwargs={"case_code": self.complaint.case_code},
            ),
            {
                "resource_ids": [resource.id],
                "recommendation_text": (
                    "Please contact a trusted safety representative and avoid "
                    "the hazard while the case is reviewed."
                ),
            },
            content_type="application/json",
            HTTP_X_CSRFTOKEN=csrf,
        )
        self.assertEqual(publish.status_code, 200)
        self.assertEqual(
            publish.json()["staff_recommendation"],
            "Please contact a trusted safety representative and avoid "
            "the hazard while the case is reviewed.",
        )
        self.assertEqual(
            publish.json()["published_support_recommendations"][0]["id"],
            resource.id,
        )

        save_recommendation = self.client.put(
            reverse(
                "api-admin-complaint-support-recommendations",
                kwargs={"case_code": self.complaint.case_code},
            ),
            {
                "recommendation_text": (
                    "Please contact a trusted safety representative and avoid "
                    "the hazard while the case is reviewed."
                )
            },
            content_type="application/json",
            HTTP_X_CSRFTOKEN=csrf,
        )
        self.assertEqual(save_recommendation.status_code, 200)
        self.assertEqual(
            save_recommendation.json()["published_support_recommendations"][0]["id"],
            resource.id,
        )

        tracking = self.client.post(
            reverse("api-complaints-lookup"),
            {"case_code": self.complaint.case_code, "pin": self.pin},
            content_type="application/json",
        )
        self.assertEqual(tracking.status_code, 200)
        self.assertEqual(
            tracking.json()["support_recommendations"][0]["name"],
            "Verified Safety Center",
        )
        self.assertEqual(
            tracking.json()["staff_recommendation"],
            "Please contact a trusted safety representative and avoid "
            "the hazard while the case is reviewed.",
        )

    def test_list_requires_staff(self):
        response = self.client.get(reverse("api-admin-complaints"))
        self.assertEqual(response.status_code, 403)
        self.client.force_login(self.staff)
        response = self.client.get(reverse("api-admin-complaints"))
        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.json()), 1)
        self.assertNotIn("description", response.json()[0])
        self.assertNotIn("safe_contact", response.json()[0])
        self.assertIn("is_overdue", response.json()[0])

    def test_summary_requires_staff(self):
        response = self.client.get(reverse("api-admin-complaint-summary"))
        self.assertEqual(response.status_code, 403)

    def test_admin_summary_counts_open_risk_and_statuses(self):
        emergency, _pin = create_complaint(
            category="threats", immediate_danger=True
        )
        resolved, _pin = create_complaint(category="verbal_harassment")
        resolved.status = "resolved"
        resolved.save(update_fields=["status"])

        self.client.force_login(self.staff)
        response = self.client.get(reverse("api-admin-complaint-summary"))

        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertEqual(data["total"], 3)
        self.assertEqual(data["open"], 2)
        self.assertEqual(data["escalated"], 1)
        self.assertEqual(data["immediate_danger"], 1)
        self.assertEqual(data["unassigned"], 2)
        self.assertEqual(data["by_status"]["resolved"], 1)
        self.assertEqual(data["by_priority"]["emergency"], 1)
        self.assertEqual(data["by_channel"]["web"], 3)
        self.assertEqual(len(data["recent"]), 3)

    def test_admin_filters_priority_and_overdue_cases(self):
        emergency, _pin = create_complaint(
            category="threats", immediate_danger=True
        )
        emergency.response_due_at = timezone.now() - timedelta(hours=1)
        emergency.save(update_fields=["response_due_at"])

        self.client.force_login(self.staff)
        response = self.client.get(
            reverse("api-admin-complaints"),
            {"priority": "emergency", "overdue": "true"},
        )

        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertEqual(len(data), 1)
        self.assertEqual(data[0]["case_code"], emergency.case_code)
        self.assertTrue(data[0]["is_overdue"])
        self.assertTrue(data[0]["escalated"])

    def test_admin_filter_by_me_returns_only_cases_assigned_to_current_staff(self):
        self.complaint.assigned_to = self.staff.username
        self.complaint.save(update_fields=["assigned_to"])
        other_case, _pin = create_complaint(category="verbal_harassment")
        other_case.assigned_to = self.worker.username
        other_case.save(update_fields=["assigned_to"])

        self.client.force_login(self.staff)
        response = self.client.get(
            reverse("api-admin-complaints"),
            {"assigned": "me"},
        )

        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertEqual(len(data), 1)
        self.assertEqual(data[0]["case_code"], self.complaint.case_code)

    def test_admin_detail_includes_private_contact_fields(self):
        self.complaint.safe_contact = "+251911000000"
        self.complaint.identity = "confidential"
        self.complaint.contact_method = "sms"
        self.complaint.save(
            update_fields=["safe_contact", "identity", "contact_method"]
        )

        self.client.force_login(self.staff)
        response = self.client.get(
            reverse(
                "api-admin-complaint-detail",
                kwargs={"case_code": self.complaint.case_code},
            )
        )

        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertEqual(data["safe_contact"], "+251911000000")
        self.assertIn("updates", data)

    def test_admin_can_set_priority(self):
        self.client.force_login(self.staff)
        response = self.client.patch(
            reverse(
                "api-admin-complaint-detail",
                kwargs={"case_code": self.complaint.case_code},
            ),
            {"priority": "emergency"},
            content_type="application/json",
        )

        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertEqual(data["priority"], "emergency")
        self.assertEqual(
            data["updates"][0]["note"], "Priority changed to Emergency."
        )
        self.complaint.refresh_from_db()
        self.assertEqual(self.complaint.priority, "emergency")

    def test_categorized_case_note_and_status_audit(self):
        self.client.force_login(self.staff)
        response = self.client.patch(
            reverse(
                "api-admin-complaint-detail",
                kwargs={"case_code": self.complaint.case_code},
            ),
            {
                "status": "acknowledged",
                "note": "Called the factory representative.",
                "note_category": "contact_attempt",
            },
            content_type="application/json",
        )
        self.assertEqual(response.status_code, 200)
        data = response.json()
        latest_update = data["updates"][0]
        self.assertEqual(latest_update["note_category"], "contact_attempt")
        self.assertEqual(
            latest_update["note_category_display"],
            "Contact attempt",
        )
        self.assertTrue(
            AdministrativeAudit.objects.filter(
                action="case_status_updated",
                target_id=self.complaint.case_code,
            ).exists()
        )

    def test_staff_can_update_case(self):
        self.client.force_login(self.staff)
        response = self.client.patch(
            reverse(
                "api-admin-complaint-detail",
                kwargs={"case_code": self.complaint.case_code},
            ),
            {
                "status": "acknowledged",
                "assigned_to": "worker-1",
                "escalated": False,
                "note": "Contacted the worker through a peer.",
            },
            content_type="application/json",
        )
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertEqual(data["status"], "acknowledged")
        self.assertEqual(data["assigned_to"], "worker-1")
        self.assertEqual(len(data["updates"]), 2)

        self.complaint.refresh_from_db()
        self.assertEqual(self.complaint.status, "acknowledged")
        self.assertEqual(self.complaint.assigned_to, "worker-1")

    def test_staff_directory_and_assignment_validation(self):
        self.client.force_login(self.staff)
        response = self.client.get(reverse("api-admin-staff"))
        self.assertEqual(response.status_code, 200)
        self.assertIn("worker-1", [item["username"] for item in response.json()])

        response = self.client.patch(
            reverse(
                "api-admin-complaint-detail",
                kwargs={"case_code": self.complaint.case_code},
            ),
            {"assigned_to": "not-a-worker"},
            content_type="application/json",
        )
        self.assertEqual(response.status_code, 400)

    def test_invalid_status_transition_is_rejected(self):
        self.complaint.status = "resolved"
        self.complaint.save(update_fields=["status"])
        self.client.force_login(self.staff)
        response = self.client.patch(
            reverse(
                "api-admin-complaint-detail",
                kwargs={"case_code": self.complaint.case_code},
            ),
            {"status": "acknowledged"},
            content_type="application/json",
        )
        self.assertEqual(response.status_code, 400)

    def test_search_and_combined_filters(self):
        self.complaint.description = "Supervisor blocked my overtime request"
        self.complaint.save(update_fields=["description"])
        emergency, _pin = create_complaint(
            category="threats",
            immediate_danger=True,
        )
        emergency.channel = "ussd"
        emergency.assigned_to = "worker-1"
        emergency.save(update_fields=["channel", "assigned_to"])

        self.client.force_login(self.staff)
        response = self.client.get(
            reverse("api-admin-complaints"),
            {
                "search": "overtime",
                "priority": "normal",
                "channel": "web",
            },
        )
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertEqual(len(data), 1)
        self.assertEqual(data[0]["case_code"], self.complaint.case_code)

    def test_duplicate_escalation_does_not_add_activity(self):
        self.complaint.escalated = True
        self.complaint.save(update_fields=["escalated"])
        initial_count = self.complaint.updates.count()
        self.client.force_login(self.staff)
        response = self.client.patch(
            reverse(
                "api-admin-complaint-detail",
                kwargs={"case_code": self.complaint.case_code},
            ),
            {"escalated": True, "note": "Escalate again"},
            content_type="application/json",
        )
        self.assertEqual(response.status_code, 200)
        self.complaint.refresh_from_db()
        self.assertEqual(self.complaint.updates.count(), initial_count)


class UssdApiTests(TestCase):
    def post_ussd(self, text, session_id="session-1", phone="+251900000000"):
        return self.client.post(
            reverse("api-ussd"),
            {"sessionId": session_id, "phoneNumber": phone, "text": text},
        )

    def test_welcome_menu_is_bilingual(self):
        response = self.post_ussd("")
        self.assertEqual(response.status_code, 200)
        self.assertIn("text/plain", response["Content-Type"])
        self.assertIn("Welcome to Factory Voice", response.content.decode())

        response = self.post_ussd("2")
        self.assertIn("ፋብሪካ ድምጽ", response.content.decode())

    def test_anonymous_ussd_report_creates_case(self):
        response = self.post_ussd("1*1*1*1*1")
        reply = response.content.decode()
        self.assertTrue(reply.startswith("END"))
        case_code = created_case_from_reply(reply)

        complaint = Complaint.objects.get(case_code=case_code)
        self.assertEqual(complaint.channel, "ussd")
        self.assertEqual(complaint.category, "sexual_harassment")
        self.assertEqual(complaint.priority, "emergency")
        self.assertEqual(complaint.contact_method, "none")
        self.assertEqual(complaint.source_session, "session-1")

    def test_confidential_contact_hashes_phone(self):
        response = self.post_ussd("1*1*1*2*2*1")
        case_code = created_case_from_reply(response.content.decode())
        complaint = Complaint.objects.get(case_code=case_code)
        self.assertEqual(complaint.identity, "confidential")
        self.assertEqual(complaint.contact_method, "sms")
        self.assertTrue(complaint.phone_hmac)
        self.assertNotIn("+251900000000", complaint.phone_hmac)

    def test_ussd_retry_does_not_duplicate_case(self):
        first = self.post_ussd("1*1*1*1*1", session_id="retry-session")
        second = self.post_ussd("1*1*1*1*1", session_id="retry-session")
        self.assertEqual(Complaint.objects.count(), 1)
        self.assertEqual(
            created_case_from_reply(first.content.decode()),
            created_case_from_reply(second.content.decode()),
        )
        self.assertNotIn("PIN:", second.content.decode())

    def test_ussd_status_and_repeat(self):
        complaint, _pin = create_complaint(category="unfair_treatment")
        response = self.post_ussd(f"1*2*{complaint.case_code}")
        reply = response.content.decode()
        self.assertIn(f"Case {complaint.case_code}", reply)
        self.assertIn("Submitted", reply)

        response = self.post_ussd(f"1*2*{complaint.case_code}*1*1")
        reply = response.content.decode()
        self.assertTrue(reply.startswith("END"))
        self.assertIn("escalated", reply)

        complaint.refresh_from_db()
        self.assertEqual(complaint.report_count, 2)
        self.assertTrue(complaint.escalated)

    def test_unknown_ussd_case(self):
        response = self.post_ussd("1*2*00000000")
        self.assertIn("No case found", response.content.decode())


class ComplaintServiceTests(TestCase):
    def test_overdue_case_is_escalated(self):
        complaint, _pin = create_complaint(category="verbal_harassment")
        complaint.response_due_at = timezone.now() - timedelta(hours=1)
        complaint.save(update_fields=["response_due_at"])

        count = apply_sla_escalations()

        self.assertEqual(count, 1)
        complaint.refresh_from_db()
        self.assertTrue(complaint.escalated)
        self.assertEqual(complaint.updates.count(), 2)
