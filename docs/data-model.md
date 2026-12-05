# Data Model

**Status:** Working implementation document  
**Purpose:** Define stable category identifiers, case/resource fields, verification states, and excluded data  

> [Project README](../README.md) · [API Contract](api-contract.md) · [SRS](SRS.md) · [Documentation index](README.md)

## Stable support categories

These IDs are shared by the frontend, AI output validation, backend matching, and resource entries.

| Stable ID | Display name |
|---|---|
| `immediate_safety` | Immediate safety |
| `medical_care` | Medical care |
| `safe_accommodation` | Safe accommodation |
| `psychosocial_support` | Psychosocial support |
| `legal_assistance` | Legal assistance |
| `protection_services` | Protection services |
| `child_protection` | Child protection |
| `food_basic_needs` | Food / basic needs |
| `transportation` | Transportation |
| `financial_economic_support` | Financial / economic support |
| `worker_rights_exploitation_support` | Worker rights / exploitation support |
| `other` | Other |

The canonical list belongs in `packages/shared` and is mirrored as constants in Django.

## Factory Voice complaint categories

| Stable ID | Display name |
|---|---|
| `sexual_harassment` | Sexual harassment |
| `verbal_harassment` | Verbal harassment |
| `threats` | Threats |
| `unfair_treatment` | Unfair treatment |
| `unsafe_conditions` | Unsafe working conditions |
| `other` | Other |

## Factory Voice case record

The `Complaint` model is the minimal operational record needed to follow up a report.

| Field | Purpose |
|---|---|
| `case_code` | Unique 8-digit numeric code that works on USSD handsets |
| `pin_hash` | Password hash of the 4-digit web lookup PIN; the raw PIN is never stored |
| `category` | Stable complaint category ID |
| `description` | Optional short description; the UI warns against identifying details |
| `channel` | `web`, `ussd`, `missed_call`, or `peer` |
| `identity` | `anonymous` or `confidential` |
| `contact_method` | `none`, `sms`, `call`, or `peer` |
| `safe_contact` | Optional safe contact number, stored only for confidential SMS/call follow-up |
| `immediate_danger` | Whether the worker reported immediate danger |
| `priority` | `normal`, `serious`, or `emergency` |
| `status` | `submitted`, `acknowledged`, `in_review`, `referred`, `resolved`, or `closed` |
| `assigned_to` | Case-worker label |
| `escalated` | Whether the case is escalated |
| `response_due_at` | SLA deadline derived from priority |
| `report_count` | Number of times the worker has reported the case |
| `phone_hmac` | Keyed HMAC of a consented phone number; never the raw USSD number |
| `source_session` | USSD session ID used for idempotent retries |
| `created_at`, `updated_at` | Timestamps |

`CaseUpdate` stores the operational trail: complaint, status, note, actor, and timestamp.

Priority rules:

- `immediate_danger=True` → `emergency`, escalated immediately.
- `sexual_harassment` or `threats` → `serious`.
- Everything else → `normal`.

Default SLA hours are `4` for emergency, `24` for serious, and `72` for normal. They are configurable through environment variables.

## Resource directory entry

| Field | Purpose |
|---|---|
| `id` | Stable resource identifier |
| `name` | Service or demo entry name |
| `category` | Stable support category ID |
| `region` | Manually selected region/coverage label |
| `service_coverage` | Plain-language coverage description |
| `contact_method` | Contact text; demo-only entries must not use real operational contacts |
| `eligibility` | Who may use the service |
| `operating_hours` | Hours or `Not verified` |
| `verification_status` | `verified`, `needs_verification`, `demo_only`, or `disabled` |
| `last_verified` | Date of verification, or `null` |
| `source` | Verification source, or `null` |
| `is_active` | Whether the entry may be shown |

Example demo entry:

```json
{
  "id": "DEMO-RES-001",
  "name": "Synthetic Support Center",
  "category": "psychosocial_support",
  "region": "Demo region",
  "service_coverage": "Example coverage area",
  "contact_method": "Demo only",
  "eligibility": "Example eligibility",
  "operating_hours": "Not verified",
  "verification_status": "demo_only",
  "last_verified": null,
  "source": null,
  "is_active": true
}
```

## Verification rules

- Only `verified` entries with a recorded `source` and current `last_verified` date may be presented as confirmed.
- `needs_verification` entries must be labeled as needing verification.
- `demo_only` entries must be labeled synthetic and non-operational.
- `disabled` entries must not be shown to users.

## Resource matching

Matching should use:

1. user-confirmed support categories;
2. optional manually selected region;
3. active status;
4. verification status;
5. plain-language eligibility and coverage text.

Matching must not use GPS, identity, perpetrator details, or inferred sensitive facts.

## Admin and operational data

Django may store administrator accounts, groups, permissions, resource entries, minimal Factory Voice case records, case-update notes, and operational health metadata.

## Explicit exclusions

No tables or models are allowed for:

- survivor names, perpetrator identities, or employer identities;
- raw USSD phone numbers;
- exact addresses;
- medical records;
- full free-text survivor histories;
- AI conversation histories;
- persistent recovery checklists;
- automatic police or employer reports.
