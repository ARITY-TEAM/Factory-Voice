"""Category recommendation validation against Factory Reset source-of-truth definitions."""

from typing import Any

from hear_me.categories import CATEGORY_IDS, CATEGORY_LABELS
from hear_me.complaints.categories import (
    COMPLAINT_CATEGORY_IDS,
    COMPLAINT_CATEGORY_LABELS,
)


class CategoryRecommendationService:
    """Validates and normalizes AI-recommended categories against canonical definitions."""

    @staticmethod
    def get_catalog(domain: str = "support") -> dict[str, str]:
        if domain == "complaint":
            return dict(COMPLAINT_CATEGORY_LABELS)
        return dict(CATEGORY_LABELS)

    @staticmethod
    def get_ordered_ids(domain: str = "support") -> tuple[str, ...]:
        if domain == "complaint":
            return COMPLAINT_CATEGORY_IDS
        return CATEGORY_IDS

    def validate_suggestions(
        self,
        raw_suggestions: Any,
        *,
        domain: str = "support",
        max_items: int = 4,
    ) -> list[dict]:
        """Filter and validate AI suggestions so invented category IDs are never returned."""
        if not isinstance(raw_suggestions, list):
            return []

        catalog = self.get_catalog(domain)
        seen: set[str] = set()
        validated: list[dict] = []

        for item in raw_suggestions:
            if isinstance(item, str):
                category_id = item.strip()
                reason = ""
                raw_confidence = None
            elif isinstance(item, dict):
                category_id = str(
                    item.get("categoryId") or item.get("category_id") or item.get("id") or ""
                ).strip()
                reason = str(item.get("reason") or "").strip()
                raw_confidence = item.get("confidence")
            else:
                continue

            # Never trust or invent category IDs not in canonical backend definitions.
            if category_id not in catalog or category_id in seen:
                continue

            seen.add(category_id)
            confidence = self._normalize_confidence(raw_confidence, reason)
            entry = {
                "categoryId": category_id,
                "categoryName": catalog[category_id],
                "reason": reason
                or f"Relevant to {catalog[category_id].lower()} based on the description.",
                "confidence": confidence,
                "isPrimary": len(validated) == 0,
            }
            validated.append(entry)
            if len(validated) >= max_items:
                break

        return validated

    @staticmethod
    def _normalize_confidence(raw_confidence: Any, reason: str):
        # Provide confidence only when it can be meaningfully justified with a reason
        if not reason:
            return None
        if raw_confidence is None or isinstance(raw_confidence, bool):
            return None
        try:
            value = float(raw_confidence)
        except (TypeError, ValueError):
            return None
        if value < 0.0 or value > 1.0:
            return None
        return round(value, 2)
