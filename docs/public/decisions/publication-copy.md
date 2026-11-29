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
