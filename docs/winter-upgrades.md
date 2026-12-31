# A winter layer for an outfit you already own

The pilot is off by default. In PowerShell, set `$env:VITE_OUTFIT_UPGRADES="true"` for a local Vite session and run `npm.cmd run dev`. Remove the variable before a normal build. The flag is a build switch, never an authorization boundary.

## Walkthrough

Start with a shirt, trousers, loafers and a light denim jacket from the real wardrobe. Generate or open that outfit. Choose **Upgrade your outfit**, office, cold weather, mainland Spain, online shopping and €43.90 during winter 2026–27. If you already have a warm coat, the first option is to use it for €0. Otherwise the straight black coat example replaces the jacket. The sample price is 3,995 cents plus 395 cents for shipping. At €43.89 the example is excluded. Pick a walk to compare cheaper alternatives. Locking the jacket prevents replacement.

The two entry points in `Planner.tsx` and `Saved.tsx` pass owned pieces into `features/upgrades/UpgradeEntry.tsx`. Examples and incomplete looks stay out. The dialog loads on demand. The rules in `recommend.ts` return one outer layer at a time, checking need, existing clothes, locks, season, occasion, channel and known costs. User-selected weather replaces a location or forecast service. Online delivery costs outside the mainland are unknown in this pilot. No delivery promise, live stock or size matching is available.

The board reuses Vesti's photo renderer for owned items. Catalog references are text only. The optional text download contains sample details and a snapshot ID. Closing the dialog drops the proposal. There is no write path to the closet, saved outfit, learning record or drafts. No checkout, wish list account or remote database is required.

## Review and publish a snapshot

The eight channel examples in `src/features/upgrades/active.json` were created for Vesti on 2026-12-31 at 05:23:05.774 UTC. The timestamps record an internal example review. No shop price was checked. Shared source, currency, category, season and permissions apply to every row. The style vocabulary supplies names, color and use. Sizes, retailer, product link and material are unknown. All prices and shipping costs are examples in integer cents. A null value prevents a budget claim.

1. Copy the active JSON into a candidate file. Use a new version, real UTC review timestamps and a unique ID per channel entry. Review the content and rights manually. The validator accepts only this closed, demo-only format.
2. With Node 24+, run `node scripts/reviewUpgradeCatalog.mjs candidate.json` to validate, normalize IDs and preview row changes. Review the full JSON diff for snapshot-level changes too.
3. Run the same command with `--activate` to archive the previous version and replace the active file locally. Commit the reviewed archive and active file together. Update translations and snapshot-specific test expectations for a new season. Rebuild to serve it. No retailer call is made per request.
4. Run `npm run typecheck`, `npm run lint`, `npm test` and `npm run build`. For the browser check, build with the flag enabled. With Playwright resolvable by Node and Chrome available, run `node scripts/checkOutfitUpgrade.cjs 390` and repeat at 320 and 1280. This optional script uses a temporary browser context, a synthetic wardrobe and a fixed winter date. It blocks third-party requests.

## Retail review on 2026-12-31

No source below supplied an authorized reusable feed. No rights to store or redistribute product metadata, display or retain retailer photographs, or process them with a model were established. Each capability needs independent review before a real integration. Never enable rights from a catalog row alone.

- [Primark Spain](https://www.primark.com/es-es/condiciones-de-uso) permits conditional, revocable links to the homepage from a compliant site owned by the publisher. Use only its homepage, no frames, endorsement, deep links, logos or item attribution. Local stock must be checked separately.
- [Mango](https://shop.mango.com/es/es/terms-and-conditions), [H&M](https://www2.hm.com/es_es/customer-service/legal-and-privacy/terms-and-conditions.html) and [Zalando](https://www.zalando.es/zalando-terms) did not establish redistribution or integration rights in the reviewed terms.
- [Zara](https://static.zara.net/static/pdfs/ES/terms-and-conditions/terms-and-conditions-es_ES-20230102.pdf), [Lefties](https://static.lefties.com/9/static2/itxwebstandard/pdfs/ES/terms-and-conditions/terms-and-conditions-es_ES.pdf?20240723022706=), [Pull&Bear](https://static.pullandbear.net/2/static2/policies/purchase_conditions/pullandbear_purchase_conditions_ES_es.pdf), [Bershka](https://static.bershka.net/4/static/itxwebstandard/docs/termsandconditions/terms_and_conditions_es_ES.pdf?ts=20261223015705), [Stradivarius](https://www.stradivarius.com/es/terms-and-conditions.html) and [Massimo Dutti](https://static.massimodutti.net/3/static2/itxwebstandard/pdf/purchase_conditions/34009450/general_conditions-5.pdf?ts=20260511114918) require rights review. Some documents were historical.
- [Springfield](https://myspringfield.com/es/es/legal-notice.html) and [Cortefiel](https://cortefiel.com/es/es/legal-notice.html) describe personal use. No authorization for a shared catalog was established.
- Amazon.es blocked automated access. SHEIN returned incomplete terms. Both are excluded.

## Why virtual try-on is off

This feature accepts no body photo. The local garment segmentation workers do not establish full-body visibility or consent. A future [MediaPipe Pose Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker/web_js) check could use a worker with detection of at least two poses to reject multiple people, incomplete framing or low resolution. Poor exposure, blur, occlusion and uncertain joint visibility need actionable feedback and calibrated thresholds. This cannot prove identity or consent. Require explicit permission, metadata stripping, deletion controls and approved references before any upload.

Cloudflare [lists](https://developers.cloudflare.com/workers-ai/platform/pricing/) a shared Workers Free allowance of 10,000 neurons per day. FLUX.2 Klein 4B costs 104.20 neurons for the first output megapixel plus input charges. The [published limits](https://developers.cloudflare.com/changelog/post/2026-01-15-flux-2-klein-4b-workers-ai/) are four references below 512×512, output dimensions 256–1920 and four fixed steps. The [weights](https://huggingface.co/black-forest-labs/FLUX.2-klein-4B) list Apache 2.0. [Data processing terms](https://developers.cloudflare.com/workers-ai/platform/data-usage/) include operational metadata and exceptions to standard inference retention.

Account eligibility, other projects' usage, remaining quota and image fidelity are unverified. Zero generation calls were made. There are no measured fidelity, artifact or latency results. Before enabling any provider, enforce server-side authorization, atomic shared and per-user reservations, deduplication, concurrency and payload caps, no paid overflow, and fail closed on missing quota. Compare authorized examples for color, pattern, texture, cut, identity preservation, proportions and artifacts before reconsidering the feature. None of these server controls are claimed to exist today.
