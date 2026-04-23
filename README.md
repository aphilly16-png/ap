# SalvageHire

Accessible, multi-agent dashboard for a UK-based salvage vehicle hire business. Six Claude-powered agents run at ~90% autonomy across onboarding, hires, fines, fleet, procurement, and analytics — a human operator only reviews/confirms the irreversible steps.

> **Status:** scaffolded monorepo with working data model, agent runtime, dashboard & portal shells, seed data, and Playwright E2E for the golden path of each agent. External integrations (OCR, DVLA VES, DVSA MOT, Adobe Sign, CAP HPI, Copart/IAA/eBay, telematics) are implemented as typed stubs in `packages/agents` with a one-function swap to a real provider.

---

## Contents

```
.
├─ apps/
│  ├─ dashboard/        # Next.js operator app (React + TS + Tailwind + shadcn/ui style)
│  └─ customer-portal/  # Public GDPR onboarding + PCN upload (mobile-friendly)
├─ packages/
│  ├─ db/               # Prisma schema + seed + client
│  └─ agents/           # Orchestrator (Anthropic SDK + tool-use) + 6 agents + approvals
├─ docker-compose.yml   # postgres / redis / minio for local dev
├─ .env.example         # full env-var catalogue
└─ README.md
```

## Quick start

```bash
cp .env.example .env
docker compose up -d                 # postgres + redis + minio
pnpm install
pnpm --filter @salvagehire/db migrate
pnpm --filter @salvagehire/db seed
pnpm dev                             # runs dashboard on :3000, portal on :3001
```

Open [http://localhost:3000](http://localhost:3000) for the operator dashboard and [http://localhost:3001/onboard](http://localhost:3001/onboard) for the customer portal.

## Architecture

| Layer | Stack |
|---|---|
| Frontend | React 18, TypeScript, Next.js 14 (App Router), Tailwind, shadcn/ui primitives via Radix, `@tanstack/react-table`, `@dnd-kit/core`, `react-aria-components`, `lucide-react` |
| Backend  | Next.js route handlers + server actions, Prisma over PostgreSQL, Redis (queues), S3-compatible object storage (MinIO locally), KMS envelope encryption for licence images |
| Auth     | Auth.js / Clerk hook point (`requireReviewer` stub in `apps/dashboard/app/api/approvals/[id]/route.ts`). RBAC: **Owner**, **Admin**, **Customer-Portal** |
| Agents   | Anthropic SDK (`claude-sonnet-4-6`) with explicit tool-use. Orchestrator at `packages/agents/src/orchestrator.ts` loops user → tool_use → tool_result → assistant until `stop_reason !== "tool_use"`. Every tool is typed with Zod. |
| HITL     | `ApprovalKind` enum + `Approval` rows. Any tool marked `requiresApproval` is gated by `HUMAN_APPROVAL_MODE=strict`; the agent receives `APPROVAL_PENDING id=…` and stops. |
| Observability | Every tool call persists an `AgentActivity` row with `reasoning` and `citations`. The **Agent activity** feed renders it chronologically. Export `OTEL_EXPORTER_OTLP_ENDPOINT` to ship traces. |

## The six agents

| Agent | Key tools | Irreversible → approval |
|---|---|---|
| **Onboarding** | `run_licence_ocr`, `verify_customer`, `notify_operator` | *(none — verification is reversible)* |
| **Hire & Agreement** | `lookup_customer_by_email`, `detect_hire_collision`, `create_hire_draft`, `prepare_hire_agreement`, `send_hire_agreement`, `search_agreements` | `SEND_CONTRACT` |
| **Fines & PCN** | `scan_pcn`, `match_fine_to_hire`, `build_tol_pack`, `raise_admin_fee_invoice`, `submit_pcn_challenge` | `SUBMIT_PCN_CHALLENGE` |
| **Fleet Maintenance** | `lookup_service_dealer`, `sync_mot`, `sync_tax_status` | *(none)* |
| **Procurement** | `scan_marketplace`, `build_market_digest`, `post_purchase_bid` | `POST_PURCHASE_BID` |
| **Analytics & Defleet** | `sync_mileage`, `ingest_repair_invoice`, `revalue_vehicle`, `fleet_valuation_summary`, `defleet_vehicle` | `DEFLEET_VEHICLE` |

Each agent lives in `packages/agents/src/agents/<name>.ts` with its own system prompt and tool list. The orchestrator:

1. Sends the user turn to `claude-sonnet-4-6` with the agent's `tools`.
2. For every `tool_use` block, validates input with Zod.
3. If the tool is approval-gated, it creates an `Approval` row and returns `APPROVAL_PENDING` to the model instead of executing.
4. Otherwise it runs the tool, persists an `AgentActivity` row, and loops.
5. Stops when Claude returns a final `text` block.

### Human approval queue guide

1. Navigate to **Approval queue** (`/approvals`).
2. Each row shows: agent, action, summary, reasoning, and the citations the agent used.
3. Keyboard: focus a row, then press <kbd>A</kbd> to approve or <kbd>R</kbd> to reject. Mouse users click the Approve/Reject buttons.
4. Approving does **not** retrigger the tool — your fleet code reads `Approval.status === APPROVED` next time the agent is invoked, or a background worker executes the deferred action. (Hook point: `apps/dashboard/app/api/approvals/[id]/route.ts`.)
5. Rejecting leaves the agent activity in place as an audit trail.

Set `HUMAN_APPROVAL_MODE=relaxed` in your `.env` to bypass the queue for development only. **Never** use this in production.

## Accessibility (WCAG 2.2 AA)

- **Landmarks & structure:** every page has `<main id="main">`, a primary `<nav aria-label="Primary">`, headings in source order, and a visible **Skip to main content** link.
- **Keyboard:** all interactive elements are native buttons/links/inputs or have explicit `role` + key handlers. Gantt bars are keyboard-movable (<kbd>←</kbd>/<kbd>→</kbd> move; <kbd>Shift</kbd> resizes end; <kbd>Alt</kbd> resizes start). Approval rows accept <kbd>A</kbd>/<kbd>R</kbd>.
- **Focus:** 3 px `#0F3D6E` focus ring on every focusable element — contrast ≥ 4.5 : 1 against paper and ink.
- **Live regions:** `LiveRegionProvider` exposes a `useAnnounce()` hook. Agent activity, collision detection, and clipboard copies are announced through polite (or assertive for errors) live regions.
- **Icons:** every icon-only button has an `aria-label`; decorative icons are `aria-hidden`.
- **Forms:** every input has a programmatically associated `<label>`; errors use `role="alert"` and `aria-invalid`; focus moves to the first invalid field on submit.
- **Reduced motion:** `@media (prefers-reduced-motion: reduce)` strips all transitions and scroll behaviour.
- **Colour:** RAG palette uses darkened AA-safe variants (`#116638`, `#8A4B00`, `#8A1C1C`) rather than saturated primaries.

Run `pnpm --filter @salvagehire/dashboard e2e` to execute the Playwright golden paths, which assert semantic structure (roles, names) as well as live-region announcements.

## UK GDPR compliance

### Lawful basis
- **Contract (Art. 6(1)(b))** for hire administration.
- **Legal obligation (Art. 6(1)(c))** for keeping records required by HMRC and DVLA.
- **Legitimate interests (Art. 6(1)(f))** for fraud prevention (licence verification, liveness).
- **Consent (Art. 6(1)(a))** is captured at onboarding with a timestamped electronic signature.

### Data minimisation
- `Customer` stores only what is needed for verification + hire.
- `LicenceAsset` stores an S3 key, a SHA-256 hash, and the KMS alias — never the raw pixels in the database.
- V5C references and DVLA lookups are operator-only (never exposed to the customer portal).

### Retention
- Default retention: **6 years** from last hire (HMRC alignment). Set per-record via `Customer.retainUntil`.
- A scheduled worker (to be wired up) must purge expired records and emit a `PiiAccessLog`.

### Right to erasure (Art. 17)
- Customer-initiated via `POST /api/customers/erasure` with `{ email }`.
- Queues an `ERASE_CUSTOMER` approval so the operator confirms there are no outstanding legal holds (unpaid fines, open invoices, tax records in the retention window) before deletion runs.

### Encryption & access
- Licence images and fine scans stored in S3 with SSE-KMS (envelope encryption). Local dev uses MinIO; configure with your own `KMS_KEY_ID` in production.
- Every PII read should go through a helper that writes a `PiiAccessLog` row (hook point — add the helper wherever you read licence pixels or DOB in analytics).

### DPIA (summary)

| Risk | Mitigation |
|---|---|
| Licence images leaked | SSE-KMS at rest, signed URLs with ≤ 60 s expiry, per-read audit log. |
| OCR/liveness false positive → incorrect hire | Confidence thresholds (OCR ≥ 0.85, liveness ≥ 0.8); mismatches flagged for operator review, never auto-verified. |
| Automated decision-making (Art. 22) | Irreversible customer-facing decisions (contract dispatch, PCN challenge, bid, defleet) require a named human reviewer — no wholly automated decisions are produced. |
| Cross-border transfer | Default S3 region is `eu-west-2`; Anthropic API traffic uses EU endpoint if configured. |
| Re-identification from repair/telematics data | VRN is the only join key exposed to agents. Never surface V5C in customer surfaces. |
| Data breach | Retention clock (`retainUntil`), encryption, access logs, and an erasure endpoint satisfy breach-reporting readiness. |

A full DPIA template lives at `docs/dpia.md` (TODO — extend with data-flow diagram before go-live).

## Env vars (see `.env.example` for the complete list)

| Group | Variables |
|---|---|
| Database / infra | `DATABASE_URL`, `REDIS_URL`, `S3_*`, `KMS_KEY_ID` |
| Auth | `AUTH_SECRET`, `AUTH_URL`, `CLERK_*` |
| Anthropic | `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL` |
| UK data providers | `DVSA_MOT_API_KEY`, `DVLA_VES_API_KEY`, `COMPANIES_HOUSE_API_KEY` |
| e-sign | `ADOBE_SIGN_INTEGRATION_KEY`, `ADOBE_SIGN_WEBHOOK_SECRET` |
| Valuations / telematics | `CAP_HPI_API_KEY`, `AUTOTRADER_RETAIL_API_KEY`, `TELEMATICS_*` |
| Calendar | `GOOGLE_CALENDAR_*`, `MS_GRAPH_*` |
| Marketplaces | `COPART_UK_API_KEY`, `IAA_API_KEY`, `EBAY_MOTORS_APP_ID`, `AUTOTRADER_FEED_KEY` |
| Safety | `HUMAN_APPROVAL_MODE` (`strict` in production), `AGENT_AUTONOMY_TARGET` |

### API-key provisioning notes

- **DVSA MOT History API** — request at `documentation.history.mot.api.gov.uk`; uses OAuth2 client-credentials (`DVSA_MOT_CLIENT_ID/SECRET`) + API key.
- **DVLA Vehicle Enquiry Service (VES)** — apply via the DVLA Developer Portal; POSTs VRN and returns tax status + MOT summary.
- **Adobe Acrobat Sign** — Integration Key (legacy) or OAuth app; configure webhook signing secret.
- **Copart UK / IAA** — partner API agreements required; use sandbox credentials until approved.
- **eBay Motors** — use the eBay Finding/Browse API with `EBAY_MOTORS_APP_ID`.
- **Facebook Marketplace / Car & Classic** — respect ToS; use vendor-approved feed where available, otherwise leave source disabled.
- **CAP HPI / Glass's / AutoTrader Retail Rating** — commercial contracts; cache responses within contractual limits.

## Testing

```bash
# Type-check everything
pnpm typecheck

# Playwright E2E (needs dev server + seed data)
pnpm dev &                     # separate terminal
pnpm --filter @salvagehire/db seed
pnpm e2e
```

The E2E spec at `apps/dashboard/e2e/golden-paths.spec.ts` covers one golden path per agent — onboarding list, hire Gantt keyboard move with live-region announcement, PCN challenge portal link, fleet road-tax copy + gov.uk deep link, procurement opportunities, analytics RAG pills, approval queue keyboard approve.

## Extending — where to plug real providers

| Stub | File | Swap to |
|---|---|---|
| `ocrLicence` | `packages/agents/src/agents/onboarding.ts` | AWS Textract / Google DocAI / GB ID-specific OCR |
| `livenessCheck` | same | AWS Rekognition / iProov / Onfido |
| `generateAgreementPdf` + `sendToAdobeSign` | `packages/agents/src/agents/hire.ts` | Your PDF renderer + Adobe Sign REST client |
| `ocrPcn` | `packages/agents/src/agents/fines.ts` | Textract with PCN template |
| `dvsaMotLookup` / `dvlaVesLookup` / `findDealer` / `addCalendarReminder` | `packages/agents/src/agents/fleet.ts` | DVSA MOT History API / DVLA VES / Main Dealer Directory / Google Calendar or Graph |
| `fetchVendorFeed` | `packages/agents/src/agents/procurement.ts` | Real Copart UK / IAA / eBay Browse clients |
| `telematicsMileage` / `valuation` / `ocrRepairInvoice` | `packages/agents/src/agents/analytics.ts` | Operator telematics / CAP HPI / Textract |
| `putEncrypted` | `apps/customer-portal/app/onboard/actions.ts` | S3 PutObject with SSE-KMS |

## License

Proprietary / all rights reserved.
