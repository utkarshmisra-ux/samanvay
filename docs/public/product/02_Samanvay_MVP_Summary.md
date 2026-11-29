# Samanvay | MVP Summary

**V0.1 · Released functional prototype · 29 November 2026**

Live prototype: https://samanvay-ashy-delta.vercel.app

## Problem and proposition

Wedding planning can span messages, spreadsheets, calls and disconnected vendor information. Samanvay explores whether a structured workspace can make that work easier to organize and track for couples, professional planners and vendors. This is a problem hypothesis; customer validation remains pending.

## Minimum viable experience

The released scope includes email authentication, database-role dashboards, essential cloud-backed planning and vendor business/calendar workflows, a limited discovery catalog and protected ownership. Couples and planners have distinct workspaces; shared cross-role editing is not a verified release feature. Manual vendor reference-payment records support tracking rather than commerce processing.

Essential business records persist in Supabase; Zustand manages active frontend state. Explicit demo data remains separately browser-local. The live verification checked representative records and routes, not every screen/editor control.

## Evidence of delivery

- Deployed on 29 November 2026 using TanStack Start, React, TypeScript, Zustand, Supabase/PostgreSQL, Vercel and Nitro.
- The accepted remaining role/RLS suite recorded 205 new PASS results. Earlier couple and persistence checks were retained separately; counts are not cumulative unique coverage.
- Predeployment acceptance includes 21 browser checks and minimal atomic planner plan creation. Final live acceptance records 39 core browser checks covering routing, reload, logout, representative persistence/isolation and Auth guards.
- Fresh signup/confirmation and password recovery/new-password login passed with explicit manual email/browser observations. Supplemental old-password rejection and operator-browser token removal remain unverified.
- Production artifact review inspected 253 files. Deployed missing-route HTTP404/application rendering passed. M1–M5 are closed for approved V0.1 scope.

The author reports a one-month AI-assisted development journey. The project start date and personal delivery narrative are author-provided, not independently established by release receipts. Test counts describe engineering verification, not traction or business impact.

## Deliberate exclusions

Cloud portfolio/private document workflows are disabled/deferred. Quotes, bookings and commerce payments are unavailable behind database holds. General server-side multi-node cycle enforcement is unverified; UI prevention remains. Runtime generative AI, advanced ranking and assistant conversation durability are deferred. Rollback rehearsal, custom domain and the full Step 124 architecture handoff remain future work.

The frontend uses the approved staging Supabase backend. No verified Git checkpoint exists in this workspace. The original source DMG remains unchanged; this portfolio was added later. Private recovery-custody records are outside this public portfolio.

## Suggested demo and validation

Demonstrate normal login, the appropriate dashboard, a representative planning journey and persistence after refresh. Explain database ownership boundaries and the disabled workflows. Use controlled accounts and a separate reviewed plan before inviting a broader audience.

Observe a realistic task without guidance; measure completion, first useful plan, return intent and qualitative friction. No adoption, revenue or quantified customer savings are established.

**Next product decision:** validate the couple's core journey before expanding marketplace functionality.

## Evidence and provenance

Reconciled on 29 November 2026 against the accepted V0.1 records; no new application tests were run. These documents were added after the original release snapshot. The verified source DMG and the 370-file baseline remain unchanged; this portfolio is a subsequent documentation addition.

- [Sanitized verification summary](../verification/release-summary.md)
- [Released architecture](../architecture/v01-architecture.md)
- [Publication differences](../release/publication-differences.md)

Engineering check counts describe their respective suites and must not be combined into a claim of unique total coverage. Market validation, adoption, revenue and quantified customer benefits remain unestablished.
