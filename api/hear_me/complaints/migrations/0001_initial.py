import django.db.models.deletion
from django.db import migrations, models


class Migration(migrations.Migration):

    initial = True

    dependencies = []

    operations = [
        migrations.CreateModel(
            name="Complaint",
            fields=[
                (
                    "id",
                    models.BigAutoField(
                        auto_created=True,
                        primary_key=True,
                        serialize=False,
                        verbose_name="ID",
                    ),
                ),
                ("case_code", models.CharField(max_length=12, unique=True)),
                ("pin_hash", models.CharField(max_length=128)),
                (
                    "category",
                    models.CharField(
                        choices=[
                            ("sexual_harassment", "Sexual harassment"),
                            ("verbal_harassment", "Verbal harassment"),
                            ("threats", "Threats"),
                            ("unfair_treatment", "Unfair treatment"),
                            ("unsafe_conditions", "Unsafe working conditions"),
                            ("other", "Other"),
                        ],
                        max_length=64,
                    ),
                ),
                ("description", models.TextField(blank=True, default="")),
                (
                    "channel",
                    models.CharField(
                        choices=[
                            ("web", "Website"),
                            ("ussd", "USSD"),
                            ("missed_call", "Missed call"),
                            ("peer", "Peer representative"),
                        ],
                        default="web",
                        max_length=20,
                    ),
                ),
                (
                    "identity",
                    models.CharField(
                        choices=[
                            ("anonymous", "Anonymous"),
                            ("confidential", "Confidential follow-up"),
                        ],
                        default="anonymous",
                        max_length=20,
                    ),
                ),
                (
                    "contact_method",
                    models.CharField(
                        choices=[
                            ("none", "No contact"),
                            ("sms", "SMS"),
                            ("call", "Phone call"),
                            ("peer", "Peer representative"),
                        ],
                        default="none",
                        max_length=20,
                    ),
                ),
                (
                    "safe_contact",
                    models.CharField(blank=True, default="", max_length=120),
                ),
                ("immediate_danger", models.BooleanField(default=False)),
                (
                    "priority",
                    models.CharField(
                        choices=[
                            ("normal", "Normal"),
                            ("serious", "Serious"),
                            ("emergency", "Emergency"),
                        ],
                        default="normal",
                        max_length=20,
                    ),
                ),
                (
                    "status",
                    models.CharField(
                        choices=[
                            ("submitted", "Submitted"),
                            ("acknowledged", "Acknowledged"),
                            ("in_review", "In review"),
                            ("referred", "Referred"),
                            ("resolved", "Resolved"),
                            ("closed", "Closed"),
                        ],
                        default="submitted",
                        max_length=20,
                    ),
                ),
                (
                    "assigned_to",
                    models.CharField(blank=True, default="", max_length=120),
                ),
                ("escalated", models.BooleanField(default=False)),
                ("response_due_at", models.DateTimeField(blank=True, null=True)),
                ("report_count", models.PositiveIntegerField(default=1)),
                ("phone_hmac", models.CharField(blank=True, default="", max_length=64)),
                (
                    "source_session",
                    models.CharField(blank=True, default="", max_length=120),
                ),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
            ],
            options={
                "ordering": ["-created_at"],
            },
        ),
        migrations.CreateModel(
            name="CaseUpdate",
            fields=[
                (
                    "id",
                    models.BigAutoField(
                        auto_created=True,
                        primary_key=True,
                        serialize=False,
                        verbose_name="ID",
                    ),
                ),
                (
                    "status",
                    models.CharField(
                        choices=[
                            ("submitted", "Submitted"),
                            ("acknowledged", "Acknowledged"),
                            ("in_review", "In review"),
                            ("referred", "Referred"),
                            ("resolved", "Resolved"),
                            ("closed", "Closed"),
                        ],
                        default="submitted",
                        max_length=20,
                    ),
                ),
                ("note", models.TextField(blank=True, default="")),
                (
                    "actor",
                    models.CharField(blank=True, default="case_worker", max_length=120),
                ),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                (
                    "complaint",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="updates",
                        to="complaints.complaint",
                    ),
                ),
            ],
            options={
                "ordering": ["-created_at"],
            },
        ),
    ]
