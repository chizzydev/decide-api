# Decide API Current Phase

## Role of this repo

For the current Decide phase, the backend is the truth layer for:

- price intelligence
- editorial verdicts
- compare payloads
- watchlist enrichment
- future retention and trust signals

The backend is expected to lead the website, and mobile should adapt only after backend and website truth are stable.

## Current Wave 1 truth

The following backend work is already live in code:

- price-intelligence endpoints:
  - `GET /api/v1/market/phones/:slug/price-history`
  - `GET /api/v1/market/deals/radar`
  - the deals radar payload now also carries support, repair, and resale signals per phone so website deal surfaces can bring long-term ownership guidance in earlier instead of waiting for detail or verdict pages
- editorial verdict endpoints:
  - `GET /api/v1/editorial/phones/:slug/buy-now-or-wait`
  - `GET /api/v1/editorial/phones/:slug/still-worth-it`
- compare now supports a canonical slug-based GET route in addition to the original interactive flow
- compare now also enriches both phones with support, repair, and resale signals so the website can render a true long-term ownership layer instead of comparing specs alone
- watchlist enrichment is live through:
  - `GET /api/v1/watchlist/me`
- catalog-fidelity Wave 2 has now started with ranked showcase curation:
  - phones now support a `showcase_priority` field
  - featured catalogue queries now order by showcase priority before name
  - admin phone editing now accepts showcase-priority updates so homepage and other starter surfaces can be curated intentionally instead of relying only on a boolean featured flag
- the next Wave 2 catalog-fidelity slice is now in code too:
  - a new `phone_variants` layer exists in migration form and backfills one default variant per phone from the current RAM/storage fields
  - `prices` now move toward variant-bound truth through `variant_id`, replacing the old one-price-per-phone-per-store assumption
  - scraper results now carry variant signals from live listing names, and price sync/test-and-save bind saved prices to a resolved phone variant instead of a flat phone/store row only
  - phone detail and admin price-management payloads now expose variant labels alongside tracked prices so web surfaces can tell users which storage/RAM combination a live price actually refers to
  - the market price-history payload now also supports `variant_id`, returns the currently selected variant, and exposes the tracked variant options for the phone so website detail pages can stop mixing configurations inside one history chart
- the next image-fidelity slice is now in code too:
  - backend image scraping now also supports a true image-audit pass that classifies active phones into localized, remote-only, fallback, missing-local-file, or missing states
  - admin now has a direct localize action for phones that still point at an external image URL, so stable local caching no longer depends only on a full repopulation run
  - the old `no-image` view now reuses that stronger audit truth instead of relying only on placeholder matching
- the next store-normalization slice is now in code too:
  - phone list/detail and recommendation-facing price queries now normalize around current store offers, so Decide stops treating the cheapest historical row for a store as if it were the current public price
  - variant-aware store offers are now resolved as `latest row per store+variant`, then collapsed into the best current offer per store for public catalogue surfaces
- the next operational Wave 2 slice is now in code too:
  - backend now exposes `GET /api/v1/admin/phones/catalog-health` as the integrated health view for showcase ranking, current-price coverage/freshness, variant binding, and image attention
  - this lets the admin website operate Wave 2 from one truth source instead of mixing unrelated ad hoc checks across several routes
- the next public-facing compare slice is now in code too:
  - compare now derives a focused tracked variant per phone instead of letting price, RAM, and storage quietly drift back to the flattened phone model
  - compare rows for `Lowest Current Price`, `Tracked pricing focus`, `RAM`, and `Storage` now follow that focused tracked configuration so the result stays internally truthful
  - the richer compare response now exposes those focused variants directly to the website for clearer buyer-facing configuration context
- the next retention-facing slice is now in code too:
  - backend now shares that same focused tracked-variant truth with watchlist responses instead of leaving saved and alert-driven surfaces on a flatter phone-wide price summary
  - watchlist items now expose the focused tracked configuration explicitly, and their best-price/freshness fields now follow that configuration where variant-bound prices exist
  - this keeps retention pages aligned with the newer phone-detail and compare truth instead of drifting into a second buyer story
- the next alert-fidelity slice is now in code too:
  - `price_alerts` now has a variant-bound migration path, and alert creation can carry `variant_id` instead of forcing every alert back to the phone model overall
  - active-alert queries now return variant label plus alert-scoped current price and freshness data, so website alert-management surfaces can stay honest about what exact tracked configuration is being watched
  - trigger matching now respects the alert's tracked configuration where present, so the alert checker no longer treats any price on the model as a match for a configuration-specific alert
  - watchlist enrichment now treats alerts as protection only when they match the saved item's focused tracked configuration, or are intentionally model-wide
- the next alert follow-through slice is now in code too:
  - active-alert payloads now also include `phone_slug`, so website alert-management surfaces can link directly into Decide detail without depending on separate watchlist lookup
  - triggered-alert payloads now include `variant_id`, which lets downstream email and UI links open the exact tracked configuration Decide was watching
  - this keeps alert creation, alert management, and alert email follow-through on one consistent configuration-aware navigation path
- the next compare follow-through slice is now in code too:
  - compare now accepts optional `left_variant_id` and `right_variant_id` so callers can request an exact tracked configuration per side instead of always falling back to auto-selected focused variants
  - this keeps compare entry from saved/alerts/watchlist configuration-aware, because the retention surfaces can now hand off their exact tracked finalists to the compare service directly
  - compare still falls back safely when a requested variant is unavailable, so buyer-facing compare pages stay resilient instead of breaking on stale variant links
- the next deals fidelity slice is now in code too:
  - the price-drop radar query now preserves the variant behind a drop by partitioning latest/previous rows at the store+variant level instead of quietly mixing configurations together
  - radar items now expose `variant_id`, `variant_label`, and tracked RAM/storage metadata, so website deal surfaces can open the right configuration and start variant-aware compare/alert flows from real backend truth
- the next catalog-operations slice is now in code too:
  - backend now has a dedicated catalog remediation service for the Wave 2 quality lanes instead of leaving those fixes scattered across unrelated admin routes
  - featured showcase order can now be normalized in one pass, missing default variants can be backfilled in batch from the flat phone RAM/storage truth, and remote-only images can be localized in batch from the same admin quality flow
  - the admin API now exposes those actions directly under the catalog-health route family, so the web quality dashboard can act on showcase, variant, image, and pricing attention from one operator surface
  - price coverage attention now also has a targeted `refresh-price-attention` action that scopes sync work to the current missing/stale public-price attention set instead of always falling back to a broad full-catalog price sync
  - image attention now also has a `repopulate-fallback-images` action, which is the higher-value lane for the current live catalogue because remote-only images are already at zero while fallback images still need recovery
  - targeted price refresh now reports truthful per-phone outcomes instead of optimistic placeholders, and transport-level scraper failures now surface as real sync errors instead of being misread as `not_found` and invalidating current prices
- phone query payloads now also normalize legacy mojibake text on the way out, so older seeded notes like grey-import and local-support guidance render clean punctuation on the website instead of leaking broken `â€` sequences to users
  - the first real cleanup run has already normalized all 57 featured showcase priorities, confirmed missing variants are still at zero, and restored 5 Jumia rows that had been wrongly invalidated by an earlier transport-failure run
  - the current live catalog-health read now shows the main remaining pressure in 106 phones missing current prices, 4 stale-current-price cases, and 119 fallback-image cases, while active variants, variant-bound current offers, remote-only images, and featured ranking are already healthy
- the next catalog-exception slice is now in code too:
  - phones now have first-class backend controls for `manual_image_url`, `manual_image_note`, `exclude_from_price_attention`, and `price_attention_note`
  - public-facing phone queries now treat `manual_image_url` as the effective image source, so a manual override becomes the stable truth across phone detail and discovery instead of only an admin-side note
  - catalog health, image audit, and remediation flows now all respect those exception controls: excluded phones no longer poison the automated missing/stale price lane, and manual image overrides are tracked as a separate operational state instead of being hidden inside generic image counts
  - the admin phone patch route now validates those exception fields directly, which keeps the operator workflow type-safe and prevents malformed override URLs or notes from leaking into the catalogue state
- the next catalog-authority operator slice is now in code too:
  - canonical phones with the wrong live slug no longer fall straight into the generic `outside canonical seed` leftover bucket
  - catalog health now exposes that as its own `canonical slug mismatch` lane with a dedicated repair action, so renamed live rows can be corrected back to the seed-backed slug before they get mistaken for deactivation candidates
  - the admin quality flow now supports both batch and per-phone canonical slug repair, and that repair also reapplies the seed-backed core fields at the same time so the row comes back in as one coherent canonical record
- the next manual-image operator slice is now in code too:
  - backend now accepts admin-only manual image uploads on `/api/v1/admin/phones/:id/manual-image-upload` instead of forcing operators to hand-manage local file paths outside the product flow
  - uploaded JPG, PNG, and WEBP files are validated, written into `C:\Users\HP\decide-web\public\images\phones`, and then persisted back onto the phone as the live `manual_image_url`
  - the API JSON body limit is now high enough for this operator flow, so local image upload can stay dependency-light and type-safe without adding multipart parsing just to support a narrow admin lane
- the next operator-queue slice is now in code too:
  - backend catalog health now also emits an `operator_queue`, which turns the current cleanup residuals into a prioritized list of human decisions instead of only spotlight summaries
  - those queue items currently cover the long-lived stubborn lanes that actually still matter after automation: unsupported pricing cases, stale-price reviews, manual-image upload candidates, remote-image localization, and unranked showcase phones
  - this keeps the backend truth aligned with the admin workflow: the website no longer has to guess which remediation action makes the most sense for each remaining issue
  - the queue is now also collapsed to one highest-priority next move per phone, with lower-priority residual lanes tracked behind it, so cleanup work can move forward phone by phone instead of repeating the same record across several queue cards at once
- the next catalog-availability plumbing slice is now in code too:
  - recommendation brand support is now centralized behind one shared `SUPPORTED_BRAND_PREFERENCES` source instead of drifting across the type layer and validator separately
  - the recommendation validator now accepts the fuller future-facing brand set cleanly, and the natural-language agent mapper now understands Oppo, Nokia, Vivo, and `hmd` -> Nokia instead of collapsing those requests back to `any`
  - this does not add missing catalog rows by itself, but it removes the old contract bottleneck so the coming catalog-authority pass can add or activate brands without reopening the recommendation schema again
- the first real catalog-authority seed slice is now in code too:
  - Vivo now exists as a first-class backend brand and has an initial authority-audited seed lane covering core Y, V, and X models from 2023 to 2025, with seed prices intentionally left empty until live Jumia/Slot availability is verified
  - Xiaomi/Redmi Note 15 family truth is now materially closer to official 2026 lineup naming: the seed now includes `Redmi Note 15`, `Redmi Note 15 5G`, `Redmi Note 15 Pro`, `Redmi Note 15 Pro 5G`, and `Redmi Note 15 Pro+ 5G` instead of the older partial/misaligned set
  - Nokia’s weakest placeholder lane has been corrected toward official HMD models by replacing the old `G310`, `G320`, and `G330` rows with authority-backed `G21`, `G11 Plus`, and `G60 5G`
  - the highest-risk same-slug tail duplicates are now retired in the seed for `OnePlus 12`, `OnePlus 13`, `OnePlus Nord CE4`, `OnePlus Nord 4`, `Itel A70`, and `Itel P55`, so those legacy addendum blocks no longer silently overwrite earlier canonical rows during reseeding
  - this slice is intentionally not the final full catalog audit yet: Konga-era comments and some legacy explanatory comments still remain in the seed, Pixel real-world duplication is still unresolved at the canonical-row level, and the remaining brand-by-brand authority sweep still needs to continue from this cleaner base
- the next catalog-authority follow-through slice is now in code too:
  - Google's canonical lane now includes official `Pixel 6a`, `Pixel 7`, and `Pixel 7 Pro` seed rows, while the later legacy Pixel duplicates have been retired so the seed no longer carries active duplicate Google slugs
  - OnePlus authority is now materially closer to official product truth in the seed: `OnePlus Nord CE3` now reflects the official Snapdragon 782G / 80W / NFC / 5G configuration story, and `OnePlus Nord CE4 Lite` now reflects the official hybrid microSD + NFC support that was missing before
  - itel's seed lane has now had the biggest official-spec drift corrected on `A70`, `A90`, `P55`, `P55 5G`, `P65`, `Power 70`, `Super 26 Ultra`, and `City 100`, removing several earlier overstatements on camera, charging, battery, and lineup naming
  - one unrelated live duplicate slug (`infinix-note-50x-5g`) was also retired during this integrity pass, and the current seed integrity check now reports no active duplicate slugs
  - this is still not the final full catalog sweep: older seed comments and legacy seeded-price assumptions remain in places, and broader manufacturer-lineup/spec verification still needs to continue through Samsung, Tecno, Infinix, Oppo, Realme, Apple, and the rest
- the next Samsung / Tecno / Infinix authority slice is now in code too:
  - Samsung's A-series lane now matches official naming/radio truth much better: `A25`, `A26`, `A34`, `A35`, `A36`, `A54`, `A55`, and `A56` now carry the correct 5G naming/state in the seed, and `Galaxy S24+` no longer understates its display resolution
  - Tecno's weakest speculative drift has been corrected at the source: `Pop 9` now reflects the official low-end 4G product instead of a fake Dimensity/48MP story, `Pop 10` no longer mislabels Android 15 as Go Edition, `Camon 50` and `Camon 50 Pro` now reflect official 4G spec reality, and the separate official `Camon 50 Pro 5G` row now exists as its own catalog phone
  - Infinix's clearest seed mismatches are also corrected: `Hot 50` no longer carries the wrong Dimensity chipset, `Note 30 VIP` now reflects its official 5G / 108MP positioning instead of an understated camera/radio story, and `Note 50 Pro+` now carries the proper `5G` model naming
  - both `C:\Users\HP\decide-api` and `C:\Users\HP\decide-web` stayed green on `npm run build` after this pass
  - this still is not the final Samsung / Tecno / Infinix completeness sweep: a few weaker rows such as the wider `Hot 50 5G` / newer Infinix branch coverage still need a later authority pass instead of being guessed into the seed
- the next recent-Infinix authority follow-through is now in too:
  - `Hot 50 5G` now exists as its own catalog row backed by the official Infinix spec payload instead of being implicitly blended into the 4G `Hot 50` story; the seed now reflects its Dimensity 6300 / 48MP / 120Hz / IP54 identity and leaves `seed_prices` empty so live Jumia/Slot scraping remains the price truth
  - `Note 50S 5G+` has been corrected from the older weaker `Note 50s 5G` placeholder into the official `5G+` product truth, including 5200mAh battery, NFC, 4K recording, Gorilla Glass 5, and IP64 instead of the earlier speculative mix
  - `Note 50 Pro+ 5G` now reflects the official premium Infinix payload much more closely too: Dimensity 8350 Ultimate, 100W wired charging, 50W wireless charging, IP64, and the OIS-backed triple-camera story are now the seed truth instead of the older understated version
  - the stale `missing phones addendum` note in this Infinix section has also been replaced with a clearer carry-forward comment, and `Note 50X 5G` is now explicitly treated as a live lineup row whose equivalent public spec payload is still harder to pin down than the other recent Note 50 extensions
- the final seed-completeness authority pass is now in too:
  - Samsung's older canonical gaps are now closed cleanly in the seed: `Galaxy A23 5G`, `Galaxy A53 5G`, the full `S22` family, and both `Z Flip 4` / `Z Fold 4` now exist as official lineup rows instead of leaving 2022 Samsung coverage oddly discontinuous
  - OnePlus now has a proper 2022-to-2025 spine instead of starting too late: `10 Pro`, `10T`, `Nord 2T 5G`, `Nord CE 2 Lite 5G`, and `Nord 3 5G` are now seeded with official-model truth
  - Xiaomi/Redmi received the strongest integrity cleanup in this pass: `Redmi 13C 5G`, `Redmi Note 12 5G`, `Redmi Note 13 5G`, `Redmi Note 14 5G`, `Xiaomi 12T`, `12T Pro`, and `13 Lite` now exist, while the existing plain `Note 12` / `13` / `14` rows were corrected away from accidental 5G chipsets and `Redmi Note 12 Pro` is now explicitly treated as the `5G` model it actually was
- Oppo, realme, and vivo no longer have their most obvious official-lineup holes either: `Oppo A60`, `Reno11 5G`, `Reno11 F 5G`, `Realme 12 5G`, `12 Pro 5G`, `13 5G`, `13+ 5G`, `vivo V29`, `Y03`, `Y04`, `Y21d`, `Y31d`, `Y31 5G`, `V40e`, `V60 Lite`, `V70`, `X100`, and `X100 Pro` are now present
  - the seed integrity check now reports no active duplicate phone slugs after this pass, and both `C:\Users\HP\decide-api` and `C:\Users\HP\decide-web` passed `npm run build`
- the next authority-tail cleanup is now in too:
  - the late carry-forward seed rows are now materially closer to official product truth instead of acting like leftover legacy placeholders: `OnePlus Nord CE4 Lite 5G` now keeps the correct official model naming, while stale seeded store prices have been removed so live Jumia/Slot scraping remains the price truth
  - itel's tail block no longer carries an unsupported `A70s` placeholder row, and the official `S23+` / `P55+` stories now reflect the right lineup naming and headline spec shape instead of the earlier mixed placeholder assumptions
  - that means the remaining authority sweep can move on from this tail cleanup into broader lineup/spec confidence work instead of repeatedly revisiting the same shaky addendum rows
- the next website-facing price-surface follow-through is now in too:
  - no backend query changes were needed; the store truth was already present in current-price payloads, and the issue turned out to be compact frontend presentation collapsing that truth too aggressively
  - the shared compact price presentation on the website now has an explicit tracked-store summary mode, so Jumia and Slot can stay visible together on discovery and compare surfaces when both current prices exist

## Important data decision

Do not create a duplicate price-history system unless there is a strong reason.

Current rule:

- the existing append-only `prices` ledger remains the historical source of truth
- denormalized snapshots should only be introduced where they materially improve page-ready or job-ready outputs

## Current operational truth

- production DB pool size is now configurable with `DATABASE_POOL_MAX`; Railway should stay small by default so public traffic does not exhaust managed database sessions
- public market endpoints now have a short in-process response cache, so repeated homepage/radar reads do not stampede the database while still staying fresh enough for launch
- if a local API/admin run points at the production `DATABASE_URL`, local scraping writes into the live production database; this updates live data, not deployed code
- browser-assisted Jumia/Jiji sync remains the fallback when Railway-hosted scraping hits anti-bot checks

- the backend production type-safe build check is healthy:

```powershell
cd C:\Users\HP\decide-api
npm run build -- --noEmit
```

- the backend now also has a safer catalog-only reseed path for authority updates:

```powershell
cd C:\Users\HP\decide-api
npm run seed:catalog
```

- `seed:catalog` updates brands, phones, variants, specs, and tags without rewriting current price rows, so it is the right way to surface catalog additions like `vivo` before the legacy seeded-price removal pass lands

- local development still depends on the real `.env`
- during Android/mobile QA, local backend access to device builds continues to use `adb reverse tcp:3001 tcp:3001`
- backend Google verification now intentionally accepts more than one legitimate Google audience when needed, so the website NextAuth flow and the mobile Google flow can share the same Decide backend without tripping `payload audience != requiredAudience`
- this variant slice still requires one runtime step before it is live in the database:
  - apply `C:\Users\HP\decide-api\src\db\migrations\010_create_phone_variants_and_variant_prices.sql`
  - restart the API after the migration
- the local database has already had `C:\Users\HP\decide-api\src\db\migrations\011_add_variant_bound_alerts.sql` applied for the current environment
- fresh environments still need that migration before variant-bound alerts and alert follow-through work correctly
- fresh environments also now need `C:\Users\HP\decide-api\src\db\migrations\012_add_catalog_exception_controls.sql` before price-tracking exceptions and manual image overrides will work live
- environments that still throw `prices_phone_id_store_unique` during price sync now need `C:\Users\HP\decide-api\src\db\migrations\013_drop_legacy_price_phone_store_uniqueness.sql`, or the helper command below, so multi-variant prices can save correctly:

```powershell
cd C:\Users\HP\decide-api
npm run repair:prices:variant-uniqueness
```

- after that repair, restart the API and rerun the affected price sync so blocked variant saves can land cleanly
- environments that will use the newer duplicate-live-phone guardrails should also apply `C:\Users\HP\decide-api\src\db\migrations\015_prevent_duplicate_active_phone_names.sql`
- the API now blocks duplicate active `brand + name` adds/renames earlier too, but the database index is still the race-safe enforcement that keeps two live copies from slipping through concurrent writes
- the new admin upload-image operator flow does not require another schema change beyond migration `012`; once that migration is present, the long-term local-image path is live after an API restart
- the next disciplined catalog-authority sweep has now pushed deeper into the live seed too:
  - the malformed Samsung duplicate-addendum tail has been repaired cleanly, `Samsung Galaxy A06` has been restored as a proper object, the canonical `S24 FE` / `S25+` / `S25 FE` / `S26` / `S26+` / `S26 Ultra` rows now reflect the newer official-spec corrections already researched, and the only remaining non-canonical Samsung addendum row intentionally kept there is the unique `Galaxy S25 Edge`
  - Tecno's seed lane is now materially healthier for current catalog truth: `Spark 30`, `Spark 30 5G`, `Spark 30C`, `Spark 30 Pro`, `Pova 7 5G`, and `Pova 7 Pro 5G` now satisfy the full seed contract with the missing display / camera / battery / radio metadata filled in from the current official product pages instead of half-complete placeholders
  - Xiaomi/Redmi and Google follow-through metadata has also been normalized so the new `Redmi Note 15 Pro` / `Pro+ 5G` rows, `POCO X6`, and the canonical older `Pixel 6a` / `Pixel 7` rows now carry the full market-support / release / seed-price fields required by backend truth
  - `npm run build` passes again in `C:\Users\HP\decide-api` after this repair-and-authority pass, which is an important checkpoint because this turn started with a temporarily broken `seed.ts` structure
- the next realme authority sweep is now in too:
  - the seed now includes the missing official realme number-series bridge from `12+ 5G` through `14 Pro+ 5G`, which materially improves brand completeness in one of the weaker current lanes
  - these rows intentionally ship with empty `seed_prices` so live Jumia/Slot scraping remains the source of pricing truth, while the catalog itself stops underrepresenting realme's 2024–2025 product family
  - `npm run build` remains green in `C:\Users\HP\decide-api` after adding those rows, so this is another clean checkpoint before the remaining brand sweeps
  - the follow-through budget/Note gap is now materially cleaner too: the seed now also carries the missing official `Realme C63`, `C63 5G`, `C65`, `C65 5G`, `C75x`, `Note 60x`, and `Note 70` rows, which closes the obvious Realme C/Note holes that had started surfacing via Jumia/Slot searches
- the next oppo authority sweep is now in too:
  - Oppo's A-series truth is materially cleaner: `A3x`, `A3`, `A5 Pro`, `A6 Pro`, and `A6 Pro 5G` now align much more closely with official Oppo product reality instead of mixing 4G/5G chipsets and speculative rugged-display assumptions
  - the Reno lane now better reflects the actual Oppo lineup naming and radio reality, with the current rows normalized toward `Reno12 5G`, `Reno12 Pro 5G`, `Reno12 F 5G`, `Reno13 F 5G`, `Reno13 5G`, `Reno13 Pro 5G`, `Reno14 5G`, and `Reno14 Pro 5G`
  - the previously missing base `Oppo Find X8` flagship is now present in the seed alongside `Find X8 Pro`, improving completeness in Oppo's premium lane without inventing local prices
  - `npm run build` is still green in `C:\Users\HP\decide-api` after this pass, so Oppo is now in a better carry-forward state before we move into the remaining brands
- the next Apple / Nokia / OnePlus authority follow-through is now in too:
  - Apple's seed lane now includes the missing `iPhone 16 Plus` and `iPhone 16 Pro`, and several newer Apple rows are materially closer to official product truth: `iPhone 16e` now carries the right A18 positioning, `iPhone Air` has corrected official weight/front-camera truth, and the `iPhone 17` / `17 Pro` / `17 Pro Max` / `17e` rows now better reflect the official 2025â€“2026 lineup shape instead of older speculative assumptions
  - Nokia's weaker lane now has a broader official HMD backbone with `Nokia C31`, `Nokia G11`, and `Nokia X30 5G` added, while the existing `G21`, `XR21`, `G11 Plus`, and `G60 5G` rows had stale labels and/or spec drift corrected
  - OnePlus did not need a broad lineup expansion in this slice, but the most speculative live row (`OnePlus 15R`) has now been tightened toward official product truth around the refresh rate and camera system instead of keeping the older invented triple-camera story
- `npm run build` is green in both `C:\Users\HP\decide-api` and `C:\Users\HP\decide-web` after this pass, which makes this another clean checkpoint before the remaining catalog-authority sweeps continue
- the Tecno authority sweep is now materially deeper too:
  - the seed now includes the previously missing current official phones that had already started surfacing in Nigerian store results, including `Tecno Pop 10 Pro`, `Spark Go 1`, `Spark Go 1S`, `Spark Go 2`, `Spark Go 3`, `Spark 40C`, `Spark 40 5G`, `Pova Curve 5G`, and `Pova 7 Ultra 5G`
  - the existing 2025 Spark / Pova truth is also cleaner: `Spark 40`, `Spark 40 Pro`, `Spark 40 Pro+`, `Pova 7`, `Pova 7 5G`, and `Pova 7 Pro 5G` now align more closely with Tecno's official product reality instead of carrying older placeholder assumptions around charging, selfie cameras, ruggedness, and radio/features
  - this sweep intentionally leaves the new rows with empty `seed_prices` so live Jumia / Slot scraping remains the pricing source of truth while the catalog itself stops underrepresenting Tecno's current lineup
- the Infinix authority sweep is now materially deeper too:
  - the seed now includes the missing newer Infinix family that had already started outrunning the catalog in Nigerian retailer results: `Smart 10 HD`, `Smart 10`, `Smart 10 Plus`, `Hot 60i`, `Hot 60i 5G`, `Hot 60 5G`, `Hot 60 Pro`, `Hot 60 Pro+`, `Note 60`, `Note 60 Edge`, `Note 60 Pro`, `Note 60 Ultra`, and `GT 30 Pro`
  - this pass intentionally keeps those additions on empty `seed_prices` so live Jumia / Slot scraping remains price truth while the catalog itself stops underrepresenting Infinix's current 2025-2026 lineup
  - one lane (`Note 60 Edge`) is still treated as retailer-confirmed authority rather than fully official-page-confirmed authority, because the live Jumia lane is clear while the public Infinix page is still much harder to pin cleanly than the rest of the Note 60 family

- the next catalog-authority cleanup follow-through is now in too:
  - catalog-only reseeds now reconcile known renamed canon phones onto their existing live rows instead of duplicating them again, which already cleaned up the live `OnePlus Nord CE4 Lite 5G`, `Itel P55+`, and earlier `Itel S26 Ultra` rename lane
  - the seed now also absorbs several clear live-but-missing canonical phones without reintroducing more hardcoded price baggage: `Tecno Spark 20 Pro+`, `Infinix Note 40 Pro 5G`, `Infinix Zero Ultra`, `iPhone 11`, `iPhone 12`, `iPhone 11 Pro`, `iPhone 11 Pro Max`, `iPhone 12 Mini`, `iPhone 12 Pro`, and `iPhone 12 Pro Max` are all now first-class seed rows with empty `seed_prices`
  - the duplicate-active Google carry-forward rows were also merged back into their canonical `pixel-*` targets in the live catalog, so the duplicate-active lane is now at zero instead of staying as known cleanup debt
- Jumia-facing Google Pixel search resilience is now stronger too: Pixel phones automatically derive `Google Pixel ...` search retries, and duplicate identity tokens like `Google Pixel Pixel 9 Pro` are collapsed by the shared matcher instead of being treated as a separate naming shape
- The catalog seed path is less brittle now too: bigint brand ids from PostgreSQL are normalized before reconciliation, and identity-equivalent slug owners are treated as the same phone instead of being misreported as slug collisions and skipped.

## Current implementation map

From the backend side, the approved feature families now stand like this:

- `Price Intelligence Engine`
  - status: substantially implemented
  - backend remaining work: current-store truth, variant cleanliness, freshness, and price provenance
- `Purchase Verdict Engine`
  - status: implemented
  - backend remaining work: continuity and data quality, not missing core APIs
- `Indexable Comparison Landing Pages`
  - status: implemented at the data-contract level
  - backend remaining work: deeper configuration-aware compare continuity and cleaner distribution-ready payload truth
- `Watchlist + Smart Alerts`
  - status: implemented in meaningful form
  - backend remaining work: stronger configuration-aware alert/watchlist fidelity
- `Used Phone Trust Layer`
  - status: implemented in lite form
  - backend remaining work: deeper model coverage and stronger data-backed used guidance
- `Longevity / Support / Resale Signals`
  - status: implemented as shared supporting intelligence
  - backend remaining work: broader reuse consistency across all buyer-facing payloads

The real unfinished backend work now mostly lives in these Wave 2 workstreams:

- `Variant & Store Truth Layer`
- `Image Reliability & Asset Sourcing`
- `Operator Quality & Catalog Exception Layer`
- `Catalog Authority & Coverage Layer`

One worthwhile later extension, once those truth layers are steadier, is:

- `Compare Distribution & Sharing`
  - backend role: support clean shareable compare truth, stronger social preview metadata inputs, and any future downloadable compare snapshot payloads
  - this should come after the current variant/store/image truth work rather than ahead of it

## Priority Order Right Now

To avoid drift, token burn, and random side quests, backend work should now be taken in this order of importance:

1. `Catalog Authority & Canonical Truth`
   - finish the remaining lineup/spec authority sweep
   - keep resolving live-vs-seed drift, duplicate live phones, and non-canonical leftovers
   - use the catalog health brand-authority summary to rank which brands still need seed/live reconciliation instead of relying on manual store browsing
   - reason: every other system depends on the phone identity being right first
2. `Variant & Store Truth`
   - keep reducing missing current prices, stale checks, unbound current offers, and variant mismatch cases
   - keep strengthening current-store provenance and freshness truth
   - reason: this is the commerce trust layer behind price intelligence, compare, watchlist, and alerts
3. `Image Reliability & Asset Sourcing`
   - reduce fallback, missing-local-file, and unresolved-image cases using trusted source recovery first, then manual local overrides where needed
   - reason: catalog trust suffers fast when pricing is right but the product image is weak or wrong
4. `Public Configuration Continuity`
   - tighten how phone detail, compare, saved, and alerts carry exact tracked variant context across flows
   - reason: this should build on stronger catalog/store truth, not run ahead of it
5. `Operator Cleanup Throughput`
   - use the quality dashboard to clear real backlog pressure
   - only add more admin plumbing when a repeated operator bottleneck proves it is necessary
   - reason: we already have enough controls to clean a lot of the remaining backlog without building new panels every turn
6. `Compare Distribution Extras`
   - downloadable compare cards and deeper social-share refinements come after the truth layers above are steadier
   - reason: distribution polish is valuable, but not ahead of catalog/store/image truth
7. `Mobile Inheritance`
   - mobile should consume the stronger backend and web truth after the current truth layers stabilize

## What Not To Default To

These are not the right default next moves unless a top-priority lane clearly blocks on them:

- more generic admin plumbing
- more light homepage/link-flow polish
- speculative seed additions without authority verification
- frontend-only workarounds for backend/catalog truth problems
- export/share extras before catalog/store/image truth is steadier

## Working Execution Rule

When choosing the next chunk, use this rule:

- pick the highest-priority unfinished lane above
- prefer the smallest chunk that materially reduces real catalog or trust risk
- finish that chunk cleanly before moving downward
- only drop to a lower-priority lane when the higher one is blocked or already materially healthy

## Current working rules

- mobile auth refresh sessions now keep the same refresh token and slide its expiry forward, so concurrent refresh requests no longer invalidate one another during active web use
- Jiji queue candidates now remember prior sync attempts through audit-backed metadata, so phones that were already retried with no saved signals no longer keep crowding out never-tried phones at the top of the admin queue
- the catalog-health operator queue now behaves more like a real work list too: each phone only occupies one queue slot at a time, and if other cleanup lanes still remain they are kept behind that top-priority recommendation instead of repeating the same phone immediately in several cards
- Vivo price scraping is now catalog-live, and the shared matcher has been corrected so Vivo is treated as a first-class brand token.
- We also fixed subtle Jumia-matching bugs where spec strings like `50MP+2MP`, `8GB +ROM 256GB`, and alphanumeric spec tokens like `3D` / `7i` were being misread as model-variant signals, which had been unfairly rejecting valid Vivo-style and itel-style listings.
- The local-image scraper now applies stronger accessory filtering too: titles like `Gorilla Glass 7i` on a real phone listing no longer get misclassified as accessories, while `case` / `pouch` / `screen protector` titles are filtered much more reliably before image repopulation tries to save them.
- Local image recovery is now higher-signal too: when Decide already has a valid current Jumia or Slot product URL in `prices`, image scraping tries that trusted live product page first before falling back to noisy search-by-name discovery.
- Slot page validation is now more resilient when a product page returns a bogus title but the final slug strongly matches the requested phone; in that case we trust the strong slug instead of rejecting a valid card.
- Variant truth is now stronger in the price sync path: when a store exposes a new RAM/storage combination that does not match the seeded default variant, Decide can create or upgrade a real `phone_variants` row instead of collapsing that price onto the wrong tracked variant. The sync also retires stale same-store prices on superseded sibling variants so old mismatches do not keep leaking into the detail page.
- The scraper no longer force-resolves a mismatched single stored variant. If listing RAM/storage disagrees with the only active variant row, we keep the scraped variant signal alive so the sync job can persist the correct tracked variant.
- The admin single-phone resync path on `/admin/sync` now routes through that same variant-aware sync engine instead of the older direct-save shortcut, so admin retries no longer drop stores like Slot just because the correct variant row needed to be created first.
- Admin price management now distinguishes tracked live stores (`jumia`, `slot`) from legacy/untracked rows in its payload and UI, and operators can purge the leftover legacy rows for a phone in one action instead of mentally mixing current live truth with old seeded stores like `konga`.
- The image-audit payload now also tells the admin UI whether image repopulation has trusted current Jumia or Slot product pages to retry from, or only lower-confidence search discovery. This makes it much clearer when `Repopulate` is a trustworthy retry versus when a manual image is probably the safer move.
- Catalog health now also treats legacy valid non-tracked store rows as a first-class cleanup lane. Phones still carrying seeded leftovers like `konga` now show up in the operator backlog, so admins can delete those rows from the main quality dashboard instead of only discovering them later in the sync screen.
- Public catalog authority now respects inactive brands much more consistently: browse/discovery phone queries, recommendation pools, deals radar, tracked price sync targets, watchlist reads, and active alert reads all exclude brands whose `is_active` flag has been turned off.
- The next catalog-authority sweep now also tightened one real lineup/spec slice instead of only adding controls: the Xiaomi Note 15 family block was cleaned up so the shared support runway is more consistent and the `Redmi Note 15 Pro` row no longer contradicts itself by claiming 5G alongside a Helio chipset.
- The Samsung A-series low-end catalog rows were also tightened in the latest sweep: `Galaxy A06 5G` now reflects the official 2025 launch profile more closely, and the stale `Galaxy A07` row was refreshed to the current 2026 LTE model with the newer screen, ingress protection, and longer support policy recorded from Samsung's official product pages.
- Catalog health now also surfaces active phones that are still live in the DB but missing from the current canonical seed source. That turns the `seeded` versus active-total mismatch after `npm run seed:catalog` into a visible admin review lane instead of a hidden operator mystery.
- The corresponding admin action is intentionally conservative: operators can deactivate those non-canonical phones one at a time after review, rather than bulk-purging rows that might still be intentional manual exceptions.
- Catalog health now also surfaces canonical seed phones that are missing from the active live catalog entirely, and the remediation layer can restore them cleanly by reactivating the best inactive row or inserting the canonical phone from seed while syncing its default variant and canonical tags without reviving old seed prices.
- Admin add/edit phone flows now also guard against accidental duplicate live rows much more directly: if an active phone with the same brand and model name already exists, the API returns a merge/edit guidance conflict instead of quietly creating a second live row with a different slug.
- backend truth should be reusable across website and later mobile surfaces
- do not build raw spec sprawl when a decision-focused payload is enough
- pricing, verdict, compare, and trust signals should stay composable rather than siloed
- new routes should follow existing controller/service/query patterns

## Carry-forward prompt

Use this if a future chat needs to continue backend work:

```text
We are continuing Decide backend work in C:\Users\HP\decide-api.

Read these first:
- C:\Users\HP\decide-api\docs\current-phase.md
- C:\Users\HP\dm\docs\final-execution-guide.md
- C:\Users\HP\dm\docs\wave-1-implementation-plan.md
- C:\Users\HP\dm\docs\phase-status.md

Important rules:
- backend leads the current phase
- website consumes the backend truth next
- avoid duplicate data systems unless denormalization clearly pays for itself
- keep payloads decision-focused and reusable
```
