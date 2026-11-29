# Publication-copy engineering decisions and learning

## PUB-001 — Build a clean, rights-cleared portfolio variant

- **WHAT:** Separate publication copy; original SVG replacements, sanitized documentation/contacts and no-backend default build. Original rights reserved, upstream notices preserved.
- **WHY:** Share the product journey without distributing unknown imagery, operational evidence or credentials.
- **IF SKIPPED:** A public snapshot could expose private fixture/custody records, require a private key to compile or redistribute an unverified image/brand mark.
- **SEVERITY:** High potential privacy/rights exposure; Medium reproducibility and attribution risk. No new deployed vulnerability is asserted.
- **HOW:** Explicit source/document allowlist; deny original images/screenshots, metadata, runtime credentials/caches and raw evidence. Preserve frozen SQL as historical reviewed artifacts. Keep original backend validation when configured, but use existing local demo when settings are absent. Record every transformed source path and file digest in the final manifest.
- **ALTERNATIVES:** Deleting image imports without replacements breaks rendering; copying private env values breaks the privacy boundary; rewriting the deployed app would violate release preservation. This publication-only variant addresses those constraints.
- **VERIFIED / LIMITS:** Fresh dependency install and build without private configuration passed. Only necessary document/asset/secret/local-render checks are run for this copy; accepted application/RLS suites are reused as historical deployed evidence. No database, deployment or original files are changed. Exact Lovable package notice text/account-specific obligations and exact UI revision remain documented qualifications; no package code/build output is uploaded. Final results are in PUBLICATION-REVIEW.json.
- **PM LEARNING:** A portfolio variant can be independently demonstrable while explicitly distinguishing its artwork, backend mode and assurance level from the live product.

## PUB-002 — Publish the reviewed source-only portfolio without reopening completed checks

- **WHAT:** Corrected outdated blanket licensing-gate wording and added the scoped source-only GO, release notes and milestone record. The owner approved an annotated v0.1.0 tag and public visibility on 29 November 2026.
- **WHY:** Distinguish applicable source redistribution obligations from follow-ups for dependency/bundle distributions that are not present here.
- **IF SKIPPED:** Readers could mistake a dependency notice gap for a current blanket prohibition, or mistake this reconstructed variant for the original deployed-source commit.
- **SEVERITY:** Medium publication/provenance accuracy risk; any unapproved private content would be High. No new application vulnerability is asserted.
- **HOW:** Preserve original-work reserved rights and all third-party notice texts; retain shadcn MIT attribution; keep legacy assets/vendor implementations excluded. Use the approved initial commit as parent and permit only named Markdown/JSON documentation changes. Create an annotated tag against the final reviewed documentation commit; visibility changes only under explicit owner approval.
- **ALTERNATIVES:** Do not relicense original work, invent upstream notices, move a published tag or rerun unchanged application suites. A documentation-only commit records the decision while retaining the original snapshot in history.
- **VERIFIED / LIMITS:** Licensing notice passages and relevant published terms reviewed; initial source/build/security results reused. The staged API-tree diff is restricted to documentation and the new text is screened for private material. GitHub visibility/tag/anonymous-read verification is recorded in the final publication receipt and release. No application code, Vercel/Supabase settings, authoritative private evidence or backups are changed. Source-only GO does not clear separately hosted legacy images or undisclosed contrary contracts.
- **PM LEARNING:** Close a gate by identifying the obligation that actually applies, then record provenance without expanding the assurance claim.
