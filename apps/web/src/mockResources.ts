import type { Resource } from "@hear-me/shared";

export const DEMO_RESOURCES: Resource[] = [
  {
    id: -1,
    name: "Synthetic Psychosocial Example",
    category: "psychosocial_support",
    region: "Demo region",
    service_coverage: "Example coverage area",
    contact_method: "Demo only - no real contact",
    eligibility: "Synthetic demo entry",
    operating_hours: "Not verified",
    verification_status: "demo_only",
    last_verified: null,
    source: "Local demonstration data",
    is_active: true,
  },
  {
    id: -2,
    name: "Synthetic Medical Example",
    category: "medical_care",
    region: "Demo region",
    service_coverage: "Example coverage area",
    contact_method: "Demo only - no real contact",
    eligibility: "Synthetic demo entry",
    operating_hours: "Not verified",
    verification_status: "demo_only",
    last_verified: null,
    source: "Local demonstration data",
    is_active: true,
  },
];
