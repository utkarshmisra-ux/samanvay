# Samanvay | Master Product Documentation

**V0.1 · Released functional prototype · 29 November 2026**

Live prototype: https://samanvay-ashy-delta.vercel.app

## 1. Executive overview

Samanvay is a wedding planning SaaS concept for India, with role-specific experiences for couples, professional planners and vendors. It brings planning tasks, timelines and vendor information into a structured workspace. The problem hypothesis is that fragmented messages, spreadsheets and manual follow-ups create avoidable coordination work. Customer validation remains pending.

The author describes a project start on 29 October 2026 and a one-month development journey. That start date and development history are author-supplied context, not independently established by release receipts. Deployment on 29 November 2026 and scoped V0.1 acceptance are recorded. AI-assisted discovery, specifications, prototyping and engineering supported the process; runtime generative AI is not a verified feature.

## 2. Product vision and personas

| Persona | Job to be done | Intended value |
| --- | --- | --- |
| Couple | Organize wedding preparation and track progress | Clarity and less coordination effort |
| Planner | Manage wedding plans and operational tasks | Repeatable planning workflows |
| Vendor | Maintain business information and availability | Clearer business information and fewer manual updates |

These are intended outcomes, not measured customer benefits. Shared couple/planner editing is not a verified release capability. Vendor discovery exposes a limited business catalog rather than private owner information.

## 3. Released scope and requirements

| Capability | V0.1 disposition |
| --- | --- |
| Email authentication and database-role dashboards | Implemented and deployed; normal login, reload, role routing and logout verified |
| Fresh signup, email confirmation and password recovery | Required live flows pass; final confirmation page and reset/new-password login include manual operator evidence |
| Essential planning and vendor persistence | Implemented; live ordinary-session writes, UI reload and cross-user isolation verified for all three personas |
| Atomic plan creation | Verified before deployment; one retained planner wedding, milestone, two tasks and one dependency |
| Vendor contacts and manual reference-payment records | Included in essential cloud integration and ownership checks; informational tracking, not payment processing |
| Vendor business profile, calendar and safe discovery catalog | Existing adapters retained and scoped staging evidence accepted; not a claim that every live screen or editor control was re-tested |
| Cloud portfolio uploads, captions/removal and private documents | Disabled or deferred; live Storage acceptance not claimed |
| Quotes, bookings and commerce payments | Disabled; restrictive database holds retained |
| Assistant and ranking | Existing rule-based assistant is distinct from generative AI; advanced AI, conversation durability and ranking enhancements deferred |
| Server-side multi-node dependency cycles | General enforcement unverified; UI cycle protection retained |

Core acceptance is a usable authenticated workspace, essential durable records and database-enforced ownership. The accepted scope supports controlled discovery and usability work; it is not a certification of all future features.

## 4. Released architecture

Browser UI → Vercel-hosted TanStack Start / React / TypeScript → staging Supabase Auth and PostgreSQL RPC/REST with RLS → adapters and Zustand active workspace → UI.

- Zustand manages active workspace and frontend state. Essential cloud business records persist in Supabase; explicit demo data remains separately browser-local. Assistant conversations remain session-only.
- Database profile roles determine dashboard routing. UI guards guide navigation; database role/ownership policies enforce access independently of the UI.
- Vendor ownership and trust-field controls protect restricted fields. Discovery uses a limited catalog.
- Calendar semantics distinguish unavailable blocked/booking entries from informational events. Calendar labels do not establish an enabled commerce-booking workflow.
- Vercel uses Nitro Build Output API v3, static assets and a Node.js 24.x SSR handler. The build command is npm run build.
- Runtime generative AI and a specific runtime AI provider are not established by release evidence. AI-assisted engineering is separate from product AI.

This is the released V0.1 architecture snapshot. The broader Step 124 architecture handoff remains future work.

## 5. Data and security decisions

The approved staging project, nsazrpclkscyzicgmrif, intentionally serves the deployed V0.1 frontend. The original Supabase project was excluded from launch work. The accepted baseline created 14 application tables. Migration 005 was already applied; 004 removed exactly 22 direct TRUNCATE grants and verified 0/28 effective application TRUNCATE combinations. Migration 006 added exactly three restrictive policies with no unrelated catalog changes.

The captured post-006 state recorded 51 public policies and eight Storage policies. Policy counts are catalog evidence, not proof of every workflow. Runtime security acceptance used ordinary authenticated synthetic sessions. Elevated credentials were used only for approved provisioning of the four remaining planner/vendor fixtures, never frontend or authorization tests. No privileged credentials belong in client code, Vercel artifacts or documentation.

## 6. Release evidence and milestones

| Milestone | Accepted outcome and evidence boundary |
| --- | --- |
| M1 — Database and mandatory security | Closed for scoped V0.1; applied migration evidence and ordinary-user authorization accepted |
| M2 — Authentication and roles | Implemented and deployed; required live Auth flows pass with stated manual email observations |
| M3 — Essential integration | Essential three-persona persistence, rehydration and ownership isolation accepted |
| M4 — Predeployment smoke | Closed for scoped V0.1; 21 browser checks, minimal atomic plan creation and affected checks accepted |
| M5 — Deployment and live verification | Closed; 39 core live browser checks plus required email flows accepted |

The remaining authorization suite recorded 205 new PASS results; the previously accepted 32 couple checks and six additional persistence checks were retained. Those suites have separate scopes and must not be added to overlapping result counts. The production artifact review inspected 253 files and found no original-project references or privileged credential patterns within that bounded inspection.

A nonexistent production route returned HTTP 404 and rendered the application Not Found page. The generated error-only reference to missing /404.html remains an artifact finding; general server-error fallback was not universally verified.

Required confirmation and recovery are accepted with explicit manual provenance. Supplemental old-password rejection was not established after a test-response parser mismatch, and token removal in the operator's browser was not independently observed. Neither is counted as a passed assertion.

## 7. Deployment and recovery reference

| Setting | Recorded value |
| --- | --- |
| Vercel project | utkarsh-pmp-roject/samanvay |
| Stable production URL | https://samanvay-ashy-delta.vercel.app |
| Deployment ID | 9rDkRz7uVVg4pnjY55wAq42kFoGh |
| Provider status | Ready, operator-reported; live availability independently verified |
| Node and build | Node.js 24.x; npm run build; automatic Nitro output handling |
| Environment | Production only; Preview not configured |
| Public variable names | VITE_SUPABASE_URL; VITE_SUPABASE_ANON_KEY |
| Backend | Staging Supabase nsazrpclkscyzicgmrif |
| Auth callbacks | Exact production /auth/confirm and /auth/reset-password URLs |

Use the existing deployment runbook for dashboard steps and commands. Existing link, build and accepted tests are checkpoints, not instructions to repeat. Rebuild/redeploy only for relevant future changes. Rollback requires an eligible reviewed deployment and database compatibility assessment; frontend rollback does not undo migrations. Custom domains and rollback rehearsal remain unexecuted.

This public repository is not a database, Auth or Storage backup. It does not include private recovery archives or their custody details. No Git commit is proved to match the original Vercel deployment.

## 8. Authoritative documentation

Private operational records are deliberately excluded. Public summaries preserve accepted counts, limits and the distinction between deployed scope and this no-backend publication demo. Historical SQL is provided as reviewed source material, not an executable setup sequence.

## 9. Proposed validation and roadmap

Run a seven-day discovery cycle with 5–10 trusted participants, initially focusing on couples. Observe plan creation, task tracking and vendor information retrieval. Measure completion, time to first useful plan, friction and return intent. Participant counts and targets here are proposals; no adoption or business-impact metrics have been measured.

For V0.2, prioritize observed friction and separate test/live data before broader onboarding. Address dependency integrity or error handling where warranted. Introduce AI, uploads and commerce only after demand validation and separate security/operational acceptance.

## 10. Release boundaries

Samanvay V0.1 is a deployed functional prototype suitable for controlled evaluation. It does not establish production-grade SaaS readiness, market fit, paid usage, revenue, quantified customer savings or runtime AI. Treat the active staging backend as serving a live prototype and protect its data accordingly.

## Evidence and provenance

Reconciled on 29 November 2026 against the accepted V0.1 records; no new application tests were run. These documents were added after the original release snapshot. The verified source DMG and the 370-file baseline remain unchanged; this portfolio is a subsequent documentation addition.

- [Sanitized verification summary](../verification/release-summary.md)
- [Released architecture](../architecture/v01-architecture.md)
- [Publication differences](../release/publication-differences.md)

Engineering check counts describe their respective suites and must not be combined into a claim of unique total coverage. Market validation, adoption, revenue and quantified customer benefits remain unestablished.
