# Samanvay V0.1

**A wedding-planning product portfolio: from problem hypothesis to a deployed, cloud-backed prototype.**

[Live deployed prototype](https://samanvay-ashy-delta.vercel.app) · [Documentation](docs/public/INDEX.md) · [User journey](docs/public/product/user-journey.md) · [Architecture](docs/public/architecture/v01-architecture.md)

> This is a separate, sanitized publication variant. Its default experience is an existing **browser-local demo with no backend configuration**. The live URL runs the accepted cloud-backed V0.1. Original illustrations, sample-contact sanitization and the no-config build option are documented [differences](docs/public/release/publication-differences.md).

![Publication-copy landing page with original artwork](docs/public/assets/publication-landing.png)

## Problem, personas and scope

Samanvay explores fragmented wedding coordination across messages, spreadsheets, tasks and vendor information. Couples organize a wedding plan; planners maintain client-wedding workspaces; vendors maintain business information and availability. Demand, adoption, revenue and quantified customer savings remain unvalidated.

The deployed release includes email authentication, database-role routing and essential Supabase-backed planning/vendor persistence. Cloud uploads/private documents and commerce remain disabled/deferred. Shared cross-role editing is not verified. The local demo can display illustrative browser-only workflows; it is not a payment processor or a real customer account system.

## Run the publication demo

Use Node.js 24.x and npm. No environment file, Supabase key, database migration, private account or platform login is required:

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run dev
```

Open the local URL printed by Vite and use **Try a demo account**. Sample identities use reserved .invalid domains; contact numbers are placeholders. Demo records stay in that browser. Do not use real personal data in the local demo.

Build with:

```sh
npm run build
```

The existing Nitro Vercel output target is retained. No deployment or account linking is needed to compile it. The clean build was verified on macOS with Node 24.22.1; other OS/native dependency combinations were not exercised.

The optional .env.example contains empty variable names only. Leave both unset for the demo. Any deliberately supplied backend setting still requires complete approved staging-only public configuration under the existing guard; no keys are distributed. This repository is not a generic fresh Supabase bootstrap. Never access the original project, reuse private fixtures or replay the release migrations against its existing backend.

## Architecture and stack

TanStack Start, React, TypeScript, Zustand, Supabase/PostgreSQL and Vercel/Nitro. The deployed browser uses normal Auth/REST/RPC sessions with database RLS; Zustand manages active frontend state. Explicit demo data remains separate and browser-local. The [architecture diagram](docs/public/architecture/v01-architecture.md) describes the deployed scope; the default local variant intentionally has no Supabase client.

## AI-assisted development

The initial frontend was created with [Lovable](https://lovable.dev). Codex assisted subsequent implementation, security checks, documentation and release preparation. Product scope and trade-offs were reviewed by the author. The assistant is rule-based; no runtime generative AI feature is claimed. The author's one-month journey is a personal narrative, distinct from independently retained release receipts.

## Verified outcomes and limits

Scoped deployed M1–M5 acceptance includes 205 new remaining authorization results, 21 predeployment browser checks and 39 core live browser assertions. These are different evidence sets, not a cumulative unique-test total or a customer KPI. Confirmation and recovery include manual operator observations. [Sanitized verification summary](docs/public/verification/release-summary.md).

Publication-copy checks are limited to installation/build, original-asset/reference validation, a local rendering/network-boundary check and secret screening. They do not rerun or newly certify the deployed cloud security suite. General server-side multi-node cycle rejection, supplemental old-password rejection and operator-browser token removal remain unverified. Full Step 124 handoff, rollback rehearsal and custom domain remain future work.

## Product portfolio

- [Master Product Documentation](docs/public/product/01_Samanvay_Master_Documentation.md)
- [MVP Summary](docs/public/product/02_Samanvay_MVP_Summary.md)
- [Product Pitch](docs/public/product/03_Samanvay_Product_Pitch.md)
- [Interview Case Study](docs/public/product/04_Samanvay_Interview_Case_Study.md)
- [Discovery journey](docs/public/discovery/product-journey.md), [decisions](docs/public/decisions/publication-copy.md), [historical SQL](docs/sql/README.md)

## Licensing and attribution

Copyright (c) 2026 Utkarsh Misra. **All rights reserved in original owned portions.** This is a public professional portfolio, not an open-source project. [LICENSE.md](LICENSE.md) grants no general reuse license and respects applicable law and GitHub platform permissions, including viewing/forking. Upstream portions retain their [own terms and notices](THIRD_PARTY_NOTICES.md). No MIT, Apache or GPL license is applied to the author's original work.

Legacy unverified photographs/favicon are not included. Replacement compositions are original SVG geometry, not traced from those files. [Asset provenance](ASSET-LICENSES.md) · [Lovable attribution review](docs/public/legal/lovable-attribution.md).

## Portfolio publication v0.1.0

[Release notes](docs/public/release/v0.1.0.md) · [Milestones](docs/public/release/milestones.md) · [Scoped licensing GO](docs/public/legal/publication-licensing-review.md)

This is the reconstructed, sanitized portfolio publication variant, based on approved snapshot `3ef6995ce49518640023f2b0a301755d07003650` plus documentation-only launch updates. It is not the exact deployed-source revision. The owner approved public launch and an annotated v0.1.0 tag on 29 November 2026. No application functionality or deployment configuration changes accompany this documentation update.

The original technical checks in PUBLICATION-REVIEW.json are reused, not repeated; its historical source snapshot is distinguished from this documentation revision. Known original-work/platform/upstream exceptions remain in LICENSE.md.
