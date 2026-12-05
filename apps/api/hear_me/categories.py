CATEGORY_LABELS = {
    "immediate_safety": "Immediate safety",
    "medical_care": "Medical care",
    "safe_accommodation": "Safe accommodation",
    "psychosocial_support": "Psychosocial support",
    "legal_assistance": "Legal assistance",
    "protection_services": "Protection services",
    "child_protection": "Child protection",
    "food_basic_needs": "Food / basic needs",
    "transportation": "Transportation",
    "financial_economic_support": "Financial / economic support",
    "worker_rights_exploitation_support": "Worker rights / exploitation support",
    "other": "Other",
}

CATEGORY_IDS = tuple(CATEGORY_LABELS)
CATEGORY_CHOICES = tuple((category_id, label) for category_id, label in CATEGORY_LABELS.items())
