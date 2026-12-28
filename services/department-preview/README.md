# Ophthalmology and dentistry staging candidates

Code-only implementation for `/ophthalmology` and `/dentistry`, using 2026-12-18 reviewed mixed-version copy. HTML contains existing Webflow classes, with native names recorded in native-styles.json. No new CSS, inline styles, assets, global code, metadata, or shared components. Existing two branch links retained.

`bootstrap.js` only executes on the two exact staging paths and exact HELIX staging host. It must be linked using its immutable Git commit SHA. It fetches that same SHA's body fragment, validates markup and local anchors, and replaces only the matching native main's children. If markup or existing Webflow main is absent (including 404), it fails closed and leaves the page alone. No production code runs, and no script modifies the Designer.

The two existing Webflow pages have no page-level GitHub head loader as of 2026-12-28. This PR does not edit the Webflow head, merge branches or publish. The PR is a review candidate; staging smoke requires the actual native routes and an explicitly approved staging-only bootstrap attachment/preview bridge. Existing eye footer script exits when the old care-source container is absent; it is not edited. Never publish the custom domains or merge main. No specialty photos are substituted. Verify the actual 390px and 1440px rendered layout and both browser engines before acceptance.

```sh
node --check services/department-preview/bootstrap.js
node --test services/department-preview/department-preview.test.mjs
```
