# A winter layer for an outfit you already own

Netlify production enables **Upgrade your outfit** and **Search local shops** for outfits created or saved with your own clothes. To reproduce the release in PowerShell, set `$env:VITE_OUTFIT_UPGRADES="true"`, `$env:VITE_LOCAL_CATALOGS="true"` and `$env:VITE_WINTER_EXAMPLES="false"` before running `npm.cmd run dev`. These flags are build switches, never authorization boundaries.

The winter examples are off in production. To try the examples locally, change `VITE_WINTER_EXAMPLES` to `"true"` with outfit upgrades enabled and restart Vite. This loads and validates the snapshot in a separate module so a broken snapshot cannot block local searches. Clear the session variables after testing.

## Local shop comparison

### Match with the catalog

From a proposal, **Another outfit** (or **Another look** on narrow screens) offers a wardrobe alternative when available and **Search shops**. Opening the shop form leaves the proposal unchanged. Choose which piece to keep and which category to replace or add. The form carries over the occasion, weather, style and garment filters. Other owned items remain in the preview, and any remaining catalog suggestions are marked separately. Change retailers on the results screen to search for the same item elsewhere. A search link does not confirm a product listing or local availability.

Open `/#combinar` or choose **Match with the catalog** in Shops or Create. Select one wardrobe item, a complementary category, an occasion and weather. The board keeps that item, adds compatible wardrobe basics when available and lets you switch between up to three visual references. It also shows an owned alternative for the selected category when available. With an empty wardrobe you can add an item or explicitly try sample clothes. Opening or reviewing an unsaved first item leaves the welcome screen in place until the first successful save.

The references are Vesti's own illustrative catalog, separate from the seasonal price examples. The in-browser ranker considers colors, occasion, weather and clothing preferences. Shop and price limit only shape the optional external search. No retailer product, price or stock is inferred from a reference. Searches use the generic reference name, never the personal item's name or photo. The board is temporary and never writes to the wardrobe or outfit draft.

### Shop directory

The **Shops** button and `/#tiendas` open the directory even with an empty wardrobe. A search term, price limit and town are optional. The catalog links open site-specific Google searches. Entering a town adds a separate Maps link per shop. These fields stay in the open dialog and do not read wardrobe data. The directory does not recommend purchases or check inventory.

**Search local shops** goes directly to the local flow. **Upgrade your outfit** lets you choose online shopping or a store.

Both routes use the original outfit filters, including exclusions and required items, to validate the proposed outfit. An existing layer comes first. The local search uses the clothing vocabulary without the demo prices. No catalog provider is connected.

Enter a Spanish municipality, choose a retailer and optionally narrow the price ceiling. Two independent links open only when selected. The Google query uses the retailer's site, a generic garment description in Spanish and the limit. Maps receives the shop and municipality. Search results can exceed the requested ceiling. The comparison filters and sorts the prices you type in cents. These estimates live in the open comparison only. No GPS data, wardrobe names, photos, user identifiers or measurements are included in either link. Check stock and prices with the retailer before travelling.

## Compare prices

**Upgrade your outfit** uses your own estimates. Online comparisons use the same search vocabulary without requesting a municipality. Primark is limited to the local flow. A search link targets a retailer domain through Google. Its presence says nothing about a specific product being sold there.

Enter an item estimate and delivery cost in euros. Leave delivery blank if unknown or type zero for free delivery. With a €43.90 limit and €3.95 delivery, the search targets items up to €39.95. An item at that price uses the exact budget. An extra cent puts the quote over the limit. Unknown delivery keeps the item outside the ranked totals, and an item already over the limit is excluded even before delivery. The Google query includes only the domain, garment description and item ceiling. Check the actual total and delivery date yourself before relying on it.

Each shop has one estimate per garment and location in the open comparison. Enter a new price to replace it. Changing shops or garments clears the input amounts. Changing preferences or closing the dialog discards the comparison. Sample prices never populate these fields. No external product becomes part of the wardrobe.

## Walkthrough with sample prices

Start with a shirt, trousers, loafers and a light denim jacket from the real wardrobe. Generate or open that outfit. Choose **Upgrade your outfit**, **Winter examples · Sample prices**, office, cold weather, mainland Spain, online shopping and €43.90 during winter 2026–27. When both an appropriate coat and a casual parka are available, the office plan prefers the coat regardless of wardrobe order. If only the parka meets the weather and outfit constraints, use it for €0. Without either, the straight black coat example replaces the jacket. The sample price is 3,995 cents plus 395 cents for shipping. At €43.89 the example is excluded. Pick a walk to compare cheaper alternatives. Locking the jacket prevents replacement.

The two entry points in `Planner.tsx` and `Saved.tsx` pass owned pieces into `features/upgrades/UpgradeEntry.tsx`. Examples and incomplete looks stay out. The dialog loads on demand. The rules in `recommend.ts` return one outer layer at a time, checking need, existing clothes, locks, season, occasion, channel and known costs. User-selected weather replaces a location or forecast service. Online delivery costs outside the mainland are unknown in this pilot. No delivery promise, live stock or size matching is available.

The board reuses Vesti's photo renderer for owned items. Catalog references are text only. The optional text download contains sample details and a snapshot ID. Closing the dialog drops the proposal. There is no write path to the closet, saved outfit, learning record or drafts. No checkout, wish list account or remote database is required.

## Review and publish a snapshot

The eight channel examples in `src/features/upgrades/active.json` were created for Vesti on 2026-12-31 at 05:23:05.774 UTC. The timestamps record an internal example review. No shop price was checked. Shared source, currency, category, season and permissions apply to every row. The style vocabulary supplies names, color and use. Sizes, retailer, product link and material are unknown. All prices and shipping costs are examples in integer cents. A null value prevents a budget claim.

1. Copy the active JSON into a candidate file. Use a new version, real UTC review timestamps and a unique ID per channel entry. Review the content and rights manually. The validator accepts only this closed, demo-only format.
2. With Node 24+, run `node scripts/reviewUpgradeCatalog.mjs candidate.json` to validate, normalize IDs and preview row changes. Review the full JSON diff for snapshot-level changes too.
3. Run the same command with `--activate` to archive the previous version and replace the active file locally. Commit the reviewed archive and active file together. A winter runs within December through March of the next year. Records may be prepared up to 30 days before the start. Recommendations omit examples reviewed over 30 days ago and explain when all matches are stale. A valid wardrobe alternative still works. Rebuild to serve the new snapshot.
4. Run `npm run typecheck`, `npm run lint`, `npm test` and `npm run build`. Tests validate the active file separately. With Playwright resolvable by Node and Chrome available, run `node scripts/checkOutfitUpgrade.cjs 390` and repeat at 320 and 1280. Add `--local` for the store search and deletion flow. Each run builds in an isolated cache with the frozen `tests/fixtures/winter-2026.json`, a synthetic wardrobe and a fixed winter date. It applies the security headers and blocks third-party requests. New prices in production do not change historical examples.

Use `--production` for both public actions without any sample prices. Use `--both` to check coexistence with seasonal examples enabled. Browser checks use a synthetic wardrobe and block external requests. They check that no upload, model download or wardrobe write is needed for an improvement. The deletion and undo checks in local mode use only the isolated test wardrobe.

## Design rationale

The original outfit and its filters are inputs to a deterministic recommendation. The chosen layer is a temporary view of the proposed change. Keeping the two separate makes cancellation safe. The same integer-cent calculation drives both the offline examples and the user's estimates, with unavailable totals represented by `null`. One reviewed snapshot can serve every comparison until the next update. Swapping suggestions causes zero retailer API calls or inference requests. No database or quota service is needed for this browser-only feature.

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
