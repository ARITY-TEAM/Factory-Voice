COMPLAINT_CATEGORY_LABELS = {
    "sexual_harassment": "Sexual harassment",
    "verbal_harassment": "Verbal harassment",
    "threats": "Threats",
    "unfair_treatment": "Unfair treatment",
    "unsafe_conditions": "Unsafe working conditions",
    "other": "Other",
}

COMPLAINT_CATEGORY_IDS = tuple(COMPLAINT_CATEGORY_LABELS)

COMPLAINT_CATEGORY_CHOICES = tuple(
    (category_id, label)
    for category_id, label in COMPLAINT_CATEGORY_LABELS.items()
)
