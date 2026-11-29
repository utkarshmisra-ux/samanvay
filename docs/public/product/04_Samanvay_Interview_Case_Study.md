# Samanvay | Interview Case Study

**Product management · AI-assisted 0-to-1 delivery · November 2026**

## 90-second interview answer

I explored how far a product manager could take an idea using AI-assisted development, beyond requirements and a clickable prototype. I chose Indian wedding planning because coordination across tasks, timelines and vendor information is a plausible problem worth validating.

I designed Samanvay for couples, planners and vendors. I translated the concept into journeys and a working prototype using AI support for specifications, prototyping and engineering. A central challenge was defining who could see and change information when multiple roles used one backend.

I drove scope and release decisions while using Codex to implement and verify changes. Essential workflows moved from browser-local business persistence to Supabase. We kept role routing separate from database ownership enforcement and disabled workflows that lacked release acceptance.

V0.1 was deployed on 29 November 2026. The accepted evidence records 205 new results in the remaining role/RLS suite, 21 predeployment browser checks and 39 core live browser checks, plus confirmation/recovery with manual observations. Those are separate suites, not customer outcomes. My next step is customer validation rather than broad feature expansion.

The author reports a 29 October start and a one-month journey; that personal timeline is author-supplied context, not independently proved by release receipts.

## STAR narrative: the hardest release decision

**Situation:** A wedding planning concept became a multi-persona prototype with authentication, cloud persistence and vendor information.

**Task:** Deliver a functional prototype while preventing users from accessing or modifying another user's protected records.

**Action:** I clarified role-specific journeys, ownership and discovery boundaries. I used database policies and ordinary authenticated sessions to verify access, rather than relying on dashboard visibility. A separate staging backend protected the original environment. I deferred cloud uploads, commerce and general server-side multi-node cycle enforcement while retaining UI cycle protection.

**Result:** Scoped M1–M5 acceptance closed and the prototype was deployed. Representative three-persona persistence, cross-user isolation, routing/reload/logout and required email flows passed with documented limits. This establishes delivery and scoped risk management, not market validation or production-grade security.

## Interview follow-ups

### How did you validate the problem?

I began with a problem hypothesis and persona-based workflows. I have not established market validation. The next step is observing real couples complete a core journey and measuring friction, completion and return intent.

### What did AI do?

AI supported discovery, specifications, prototyping, implementation, architecture exploration and test assistance. I reviewed trade-offs and evidence. Runtime generative AI is not a verified feature; the existing rule-based assistant must not be presented as a live AI agent.

### Why Supabase?

It combined PostgreSQL, Auth and row-level policies, allowing essential cloud persistence without separate infrastructure services. The trade-off is the need to design and verify identity, role, ownership and data boundaries. The deployed prototype intentionally uses staging; the original backend remains excluded.

### RBAC versus RLS?

Role-based authorization defines allowed classes of actions. RLS constrains individual rows according to authenticated identity and policy. Showing a vendor dashboard does not prevent direct API access to another vendor's records; database enforcement and normal-user tests are necessary.

### Why defer features?

I prioritized a usable core and mandatory safeguards. Cloud uploads and commerce need separate operational/security acceptance. General server-side multi-node cycle rejection is unverified and remains an own-workspace integrity risk, not a claimed cross-tenant breach. Shared couple/planner editing was not established as a release feature.

### What remained unverified?

The supplemental old-password assertion hit a test-response parser mismatch and was not reverified. Recovery/new-password login is accepted operator evidence; operator-browser token removal was not independently observed. Rollback rehearsal, custom domain, the full Step 124 handoff and Git checkpoint remain pending/future. A source backup is not a live database/Auth/Storage restore.

### What would you do differently?

Start with one persona and a core journey, validate the riskiest assumption earlier and set explicit acceptance criteria before expanding infrastructure or roles. Maintain a short validation cycle and keep engineering counts separate from product outcomes.

### What metrics would you track?

First useful plan, task completion, time to value, return intent and qualitative coordination friction. No adoption, revenue or quantified customer benefit is established.

## Resume-ready bullets

- Led product scope, journeys and release decisions for Samanvay, an AI-assisted wedding planning prototype deployed to Vercel on 29 November 2026; customer validation is the next milestone.
- Defined role-specific workflows and ownership boundaries with Supabase/PostgreSQL and a React/TypeScript frontend; delivery evidence includes accepted ordinary-user security checks and scoped predeployment/live browser verification.

These bullets describe the author's account of their contribution; release receipts substantiate the technical outcomes rather than independently verifying individual attribution.

## Demo sequence: three minutes

Explain the hypothesis and one persona, demonstrate an enabled planning journey and reload, then explain role/ownership controls and scope exclusions. Use controlled accounts. Finish with the validation plan and distinguish verified implementation from future product direction.

Live prototype: https://samanvay-ashy-delta.vercel.app

## Evidence and provenance

Reconciled on 29 November 2026 against the accepted V0.1 records; no new application tests were run. These documents were added after the original release snapshot. The verified source DMG and the 370-file baseline remain unchanged; this portfolio is a subsequent documentation addition.

- [Sanitized verification summary](../verification/release-summary.md)
- [Released architecture](../architecture/v01-architecture.md)
- [Publication differences](../release/publication-differences.md)

Engineering check counts describe their respective suites and must not be combined into a claim of unique total coverage. Market validation, adoption, revenue and quantified customer benefits remain unestablished.
