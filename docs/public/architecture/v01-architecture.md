# V0.1 released architecture

Copyright (c) 2026 Utkarsh Misra. All rights reserved in original portions.

![Released Samanvay V0.1 architecture](v01-architecture.svg)

Vercel delivers SSR/static UI. The browser's Supabase client handles Auth and ordinary authenticated REST/RPC requests directly; this diagram does not imply a privileged Vercel backend proxy. Database role/ownership policies enforce protected-row access. Zustand manages active state; essential cloud business records are durable in Supabase. Explicit demo data is separately browser-local.

The released client intentionally guards the approved staging backend. Publishing source does not include private fixture credentials, a database dump, Auth accounts or Storage objects. No service-role key belongs in client code. Rule-based assistant behavior is separate from future generative AI.

Verification: source review of Gate, staging configuration, workspace loaders/adapters and retained V0.1 acceptance. The visual documents the current scope only; the full Step 124 architecture handoff and general server-side multi-node cycle enforcement remain future/unverified. SVG uses original geometric/text composition with no external resources or uncleared images. No application tests or infrastructure changes were performed.
