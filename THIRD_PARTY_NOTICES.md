# Third-party notices and licensing boundary

Copyright in Samanvay's original portions is reserved under LICENSE.md. This does not relicense third-party work. Preserve copyright, license and NOTICE material associated with all third-party portions; their owners' permissions and conditions continue to apply.

## Preserved records

- [Dependency inventory](docs/public/legal/dependency-licenses.json): 592 lockfile package entries, including direct/transitive versions, declared licenses and preservation status.
- [Verbatim license/notice bundle](docs/public/legal/third-party-license-texts.txt): 506 identified locally installed notice files plus four upstream license references. Notice bytes are retained between markers; they are not the author's general project license.
- Local package files and the dependency lockfiles remain unchanged. node_modules and generated build output are excluded from publication.

## Components, fonts and templates

Most direct dependencies declare MIT; TypeScript and class-variance-authority declare Apache-2.0, while Lucide declares ISC and preserves Feather attribution. Transitive declarations include Lightning CSS MPL-2.0, caniuse-lite CC-BY-4.0 and argparse Python-2.0. No blanket MIT/Apache/GPL claim is made for Samanvay.

The local UI configuration and initial prototype plan identify shadcn/ui. Its upstream MIT notice is preserved; exact local component lineage/revision still needs review before final publication. The Embla 8.6.0 upstream MIT notice is preserved for the matching dependency version. DM Sans and Cormorant Garamond OFL references are preserved; font binaries are not copied here. Keep applicable upstream terms if font files are later redistributed.

The Lovable scaffold/config dependency declares MIT in its installed package metadata, but its complete upstream license/copyright text was not found locally or at the checked public repository license path. This is an unresolved attribution-completeness item, not permission to replace its terms with this project's reserved-rights notice. No package implementation is vendored here; confirm the applicable complete upstream notice before separately distributing that dependency or compiled bundles. The unresolved notice is retained as an explicit qualification.

## Asset hold

The eight legacy JPEGs and favicon are excluded, not licensed by assumption. This clean copy supplies original SVG replacements; see [ASSET-LICENSES.md](ASSET-LICENSES.md). Existing screenshot copies remain excluded.

## Remaining review

The inventory preserves known terms and identifies unavailable notice texts; it does not certify all licensing obligations satisfied. Exact third-party source/template provenance, the remaining direct-package notice and legacy/replacement asset clearance remain publication gates. Review obligations for whatever is actually redistributed, rather than assuming every installed dependency is copied into the repository.
