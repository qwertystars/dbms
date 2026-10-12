# Documentation Index

Use this file as the context router. Load only what the task needs.

## First-time repository understanding

Read:

1. `../AGENTS.md`
2. `product/product-spec.md`
3. `execution/current-state.md`
4. `architecture/backend-architecture.md`
5. `contracts/data-model.md`

## Banyan brand and next-phase spec

Read:

- `product/banyan-spec.md`: brand kit (tokens, type, logo, voice) and the next-phase product plan. Check `execution/current-state.md` for which parts exist and which conflicts are still open.

## Source interpretation and assumptions

Read:

- `product/source-notes.md`

Use this when a requirement appears to come from the original handwritten sketch or when deciding whether an inferred feature is actually required.

## Adding or changing family-tree behavior

Read:

- `domain/business-logic.md`
- `domain/invariants.md`
- `contracts/data-model.md`
- `contracts/api-contract.md`
- `architecture/decisions/ADR-001-family-graph-model.md`
- `quality/testing-strategy.md`

## Changing roles or permissions

Read:

- `product/product-spec.md`
- `domain/business-logic.md`
- `domain/invariants.md`
- `security/security-model.md`
- `contracts/api-contract.md`

## Changing person profiles

Read:

- `domain/business-logic.md`
- `domain/invariants.md`
- `contracts/data-model.md`
- `security/security-model.md`

## Changing the family directory or help requests ("who does what")

Read:

- `product/product-spec.md` (CAP-NETWORK-01, CAP-HELP-01)
- `domain/business-logic.md` (RULE-PERSON-07/08, RULE-HELP-\*)
- `domain/invariants.md` (INV-PERSON-03, INV-HELP-\*)
- `contracts/api-contract.md` (API-DIRECTORY-01, API-HELP-\*)
- `contracts/data-model.md` (Person, HelpRequest, HelpReply)

## Changing the user interface

Read:

- `../DESIGN.md`: the implementation contract (tokens, type, spacing, primitives,
  motion, responsive rules, accessibility constraints, accepted debt)
- `product/banyan-spec.md` §3: the brand kit the design system is built on

## Adding social features

Read:

- `product/product-spec.md`
- `domain/business-logic.md`
- `contracts/data-model.md`
- `contracts/api-contract.md`

## Changing authentication or account linking

Read:

- `architecture/decisions/ADR-002-account-person-separation.md`
- `security/security-model.md`
- `contracts/data-model.md`
- `domain/invariants.md`

## Changing the database

Read:

- `contracts/data-model.md`
- `domain/invariants.md`
- `architecture/backend-architecture.md`
- `operations/deployment.md`
- `quality/testing-strategy.md`

## Changing architecture

Read:

- `architecture/backend-architecture.md`
- `architecture/decisions/README.md`
- relevant ADRs
- `execution/current-state.md`

## Deployment or operations

Read:

- `operations/deployment.md`
- `operations/observability.md`
- `execution/current-state.md`

## Implementing the next feature

Read:

- `execution/implementation-plan.md`
- then follow the task-specific route above.
