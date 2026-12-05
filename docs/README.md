# Factory Voice (HEAR ME) Documentation

This folder contains the working documentation for the Factory Voice worker-protection
prototype built on the HEAR ME support-navigation scaffold.

## Status

The prototype includes a website, anonymous case reporting and tracking, staff
case administration, an optional support explorer, and a stateless USSD callback.
It is not an emergency service, a verified referral directory, or a clinical or
legal service. Demo resources are synthetic and must never be presented as real.

For setup, commands, URLs, and repository conventions, start with the
[project README](../README.md).

## Documentation

| Document | Purpose |
|---|---|
| [Software Requirements Specification](SRS.md) | Functional, non-functional, safety, privacy, AI, and acceptance requirements |
| [Architecture](architecture.md) | Selected stack, components, request flows, and deployment boundaries |
| [API Contract](api-contract.md) | Public, staff, complaint, USSD, resource, category, and AI endpoints |
| [Data Model](data-model.md) | Category IDs, case fields, resource fields, verification states, and exclusions |
| [Safety](safety.md) | Survivor-centred rules, minor safeguards, AI boundaries, and prohibited behavior |
| [Security and Privacy](security-privacy.md) | Data minimization, logging, access control, secrets, USSD, and AI privacy |
| [Validation](VALIDATION.md) | Prototype assumptions, deployment gates, open questions, and sign-off records |
| [Test Plan](test-plan.md) | Acceptance, AI, privacy, safety, mobile, and fallback checks |
| [Demo Script](demo-script.md) | Synthetic end-to-end demonstration and claims to avoid |
| [Project Structure](project-structure.md) | Monorepo layout, ownership, and where to make changes |
| [AI Module](ai-module.md) | AI subsystem, Gemini and Hasab provider integrations, endpoints, and setup |
| [AI Manual Testing](ai-manual-testing.md) | Manual integration checks for configured Gemini or Hasab providers |

## Build summary

| Area | Choice |
|---|---|
| Backend | Python, Django, Django REST Framework |
| Frontend | TypeScript, React, Vite |
| Channels | Website and USSD through an Africa's Talking-style callback |
| Shared code | Category IDs and API types in `packages/shared` |
| Database | SQLite for the prototype; PostgreSQL for a shared deployment |
| AI | Mock analyzer by default; approved provider only after review |
| Repository | Single pnpm/TypeScript monorepo with a Python backend |

## Reading order

Builders should read:

1. [Project README](../README.md) for setup and current behavior.
2. [SRS](SRS.md) for the agreed product and safety boundaries.
3. [Architecture](architecture.md), [API Contract](api-contract.md), and [Data Model](data-model.md) for implementation.
4. [Safety](safety.md) and [Security and Privacy](security-privacy.md) before adding features or copy.
5. [Test Plan](test-plan.md) and [Validation](VALIDATION.md) before changing behavior or preparing a deployment.

## Non-negotiable documentation rules

- Keep synthetic demo data clearly labeled `demo_only`.
- Do not invent or verify services, contacts, addresses, hours, or referral outcomes.
- Do not describe HEAR ME or Factory Voice as an emergency or child-protection service.
- Keep AI optional and manual flows usable without AI.
- Do not document raw survivor stories, PINs, phone numbers, or identifying examples.
- Update related documents whenever an API, model, safety rule, or setup command changes.
