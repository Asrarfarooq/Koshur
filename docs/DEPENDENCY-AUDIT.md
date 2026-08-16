# Dependency audit

Last checked: 2026-08-15

`npm audit --omit=dev` reports transitive advisories in Expo SDK 57's build toolchain:

- `image-size`, reached through Metro, for denial-of-service issues in ICNS, JXL, and HEIF parsing
- `uuid`, reached through Expo config plugins and `xcode`, for a bounds-check issue in legacy buffer-based UUID APIs

These packages are used while bundling or configuring native projects; they are not part of Koshur's document data or editor runtime. npm currently offers only `npm audit fix --force`, which would replace Expo 57 with Expo 53 and break the project's version contract. Do not apply that downgrade.

Re-run the audit when Expo SDK 57 publishes compatible Metro/config-plugin updates, and take the non-breaking upgrade as soon as Expo exposes one.
