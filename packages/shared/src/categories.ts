export type SupportCategoryId =
  | "immediate_safety"
  | "medical_care"
  | "safe_accommodation"
  | "psychosocial_support"
  | "legal_assistance"
  | "protection_services"
  | "child_protection"
  | "food_basic_needs"
  | "transportation"
  | "financial_economic_support"
  | "worker_rights_exploitation_support"
  | "other";

export interface CategoryDefinition {
  id: SupportCategoryId;
  displayName: string;
}

export const CATEGORIES: readonly CategoryDefinition[] = [
  { id: "immediate_safety", displayName: "Immediate safety" },
  { id: "medical_care", displayName: "Medical care" },
  { id: "safe_accommodation", displayName: "Safe accommodation" },
  { id: "psychosocial_support", displayName: "Psychosocial support" },
  { id: "legal_assistance", displayName: "Legal assistance" },
  { id: "protection_services", displayName: "Protection services" },
  { id: "child_protection", displayName: "Child protection" },
  { id: "food_basic_needs", displayName: "Food / basic needs" },
  { id: "transportation", displayName: "Transportation" },
  { id: "financial_economic_support", displayName: "Financial / economic support" },
  {
    id: "worker_rights_exploitation_support",
    displayName: "Worker rights / exploitation support",
  },
  { id: "other", displayName: "Other" },
];

export const CATEGORY_IDS: readonly SupportCategoryId[] = CATEGORIES.map(
  (category) => category.id,
);
