from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("complaints", "0003_caseupdate_note_category"),
    ]

    operations = [
        migrations.AddField(
            model_name="complaint",
            name="staff_recommendation",
            field=models.TextField(blank=True, default=""),
        ),
    ]
