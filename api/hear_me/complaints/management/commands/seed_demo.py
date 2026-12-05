import os

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand

from hear_me.complaints.models import Complaint
from hear_me.complaints.services import create_complaint


DEMO_SAMPLES = [
    {
        "category": "unsafe_conditions",
        "description": (
            "The emergency exit near the sewing floor is blocked by stacked "
            "fabric boxes."
        ),
        "immediate_danger": False,
        "identity": "anonymous",
    },
    {
        "category": "verbal_harassment",
        "description": (
            "A supervisor repeatedly shouts at workers during shifts, which "
            "makes the floor feel unsafe."
        ),
        "immediate_danger": False,
        "identity": "confidential",
        "contact_method": "peer",
    },
    {
        "category": "threats",
        "description": "A manager threatened to withhold pay after a complaint.",
        "immediate_danger": True,
        "identity": "anonymous",
    },
]


class Command(BaseCommand):
    help = "Create a demo staff user and, if empty, sample cases for local review."

    def add_arguments(self, parser):
        parser.add_argument(
            "--username",
            default=os.getenv("DEMO_STAFF_USERNAME", "staff"),
            help="Staff username to create or update (default: staff).",
        )
        parser.add_argument(
            "--password",
            default=os.getenv("DEMO_STAFF_PASSWORD", "factoryvoice"),
            help="Staff password to set (default: factoryvoice).",
        )
        parser.add_argument(
            "--no-samples",
            action="store_true",
            help="Only create the staff user, do not add sample cases.",
        )

    def handle(self, *args, **options):
        username = options["username"]
        password = options["password"]
        User = get_user_model()

        user, created = User.objects.get_or_create(username=username)
        user.is_staff = True
        user.is_active = True
        user.set_password(password)
        user.save()

        action = "Created" if created else "Updated"
        self.stdout.write(
            self.style.SUCCESS(
                f"{action} staff user '{username}' (password: {password})."
            )
        )

        if options["no_samples"]:
            return

        if Complaint.objects.exists():
            self.stdout.write("Cases already exist; skipping sample data.")
            return

        for sample in DEMO_SAMPLES:
            create_complaint(**sample)
        self.stdout.write(
            self.style.SUCCESS(f"Added {len(DEMO_SAMPLES)} sample cases.")
        )
