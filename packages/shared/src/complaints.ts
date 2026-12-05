export type ComplaintCategoryId =
  | "sexual_harassment"
  | "verbal_harassment"
  | "threats"
  | "unfair_treatment"
  | "unsafe_conditions"
  | "other";

export interface ComplaintCategoryDefinition {
  id: ComplaintCategoryId;
  displayName: string;
}

export const COMPLAINT_CATEGORIES: readonly ComplaintCategoryDefinition[] = [
  { id: "sexual_harassment", displayName: "Sexual harassment" },
  { id: "verbal_harassment", displayName: "Verbal harassment" },
  { id: "threats", displayName: "Threats" },
  { id: "unfair_treatment", displayName: "Unfair treatment" },
  { id: "unsafe_conditions", displayName: "Unsafe working conditions" },
  { id: "other", displayName: "Other" },
];

export type ComplaintIdentity = "anonymous" | "confidential";

export type ComplaintContactMethod = "none" | "sms" | "call" | "peer";

export interface ComplaintCreateRequest {
  channel?: "web" | "missed_call";
  category: ComplaintCategoryId;
  description?: string;
  identity: ComplaintIdentity;
  contact_method: ComplaintContactMethod;
  safe_contact?: string;
  immediate_danger?: boolean;
  language?: "en" | "am";
}

export interface ComplaintCreatedResponse {
  case_code: string;
  pin: string | null;
  status: string;
  status_display: string;
  priority: string;
  channel: string;
}

export interface PublishedSupportRecommendation {
  id: number;
  name: string;
  category: string;
  category_display: string;
  region: string;
  service_coverage: string;
  contact_method: string;
  eligibility: string;
  operating_hours: string;
  last_verified: string | null;
  source: string;
}

export interface ComplaintStatusResponse {
  case_code: string;
  category: ComplaintCategoryId;
  category_display: string;
  immediate_danger: boolean;
  staff_recommendation: string;
  status: string;
  status_display: string;
  priority: string;
  priority_display: string;
  escalated: boolean;
  report_count: number;
  created_at: string;
  updated_at: string;
  message: string;
  support_recommendations: PublishedSupportRecommendation[];
}
