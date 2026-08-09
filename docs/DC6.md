# DC6 localized landing draft

Status: owner-approved localized release.

## Preservation contract

The localized landing is generated from the existing root page. The build refuses to run if any protected file changes:

- `index.html`, `styles.css`, and `behavior.js`
- App Store and Google Play badge assets
- app icon and root Open Graph image
- all six existing English screenshots
- all six existing Spanish screenshots

Store links, badge assets, badge heights, and badge markup are validated on every route. The root page remains the original EN/ES page.

This contract follows the prevention pattern documented after the Manna localization regression: localization is allowed to add routes and route-only behavior, but not rewrite shared presentation or the root landing.

## Published locale routes

| Locale | Route | Screenshot source |
| --- | --- | --- |
| English | `/en/` | protected existing EN assets |
| Spanish | `/es/` | protected existing ES assets |
| Portuguese (Brazil) | `/pt-br/` | DC5 phone RAW |
| Indonesian | `/id/` | DC5 phone RAW |
| Turkish | `/tr/` | DC5 phone RAW |
| German | `/de/` | DC5 phone RAW |
| French | `/fr/` | DC5 phone RAW |
| Italian | `/it/` | DC5 phone RAW |
| Polish | `/pl/` | DC5 phone RAW |
| Japanese | `/ja/` | DC5 phone RAW |
| Korean | `/ko/` | DC5 phone RAW |

Each route uses the same six scene sequence as the existing page: ask, tone, answer, journal, share, and daybreak. All 66 landing screenshot files validate at 720 by 1564. The DC5 source validation records the app as forced unlocked, with system chrome and Dynamic Island absent.

## Localization and legal fallback

- English and Spanish visible copy and screenshot selections come directly from the protected root pairs.
- The other nine routes use localized page copy and their matching DC5 screenshots.
- App terminology is aligned with the ARB dictionaries, including localized theme names, Indonesian `nada`, and Japanese `あなたの宇宙`.
- Spanish uses the Spanish privacy policy and terms pages.
- Every other locale uses the English privacy policy and terms pages, with an explicit English-language disclosure in the localized link label.
- Privacy and terms pages themselves were not localized or changed.

## SEO and route behavior

Every locale route has:

- an ASO-first title and localized meta description
- a self canonical
- reciprocal hreflang entries for all 11 routes plus x-default
- localized Open Graph and Twitter metadata
- honest `MobileApplication` JSON-LD with no invented ratings or reviews
- all six localized screenshots in schema and descriptive localized alt text
- eager, preloaded hero screenshot and lazy remaining screenshots
- crawlable real App Store and Google Play links
- route selector navigation without browser-language redirection or persisted locale state

The sitemap includes the root and all 11 locale routes. `robots.txt` references the landing sitemap.

## Verification

`npm test` rebuilds the routes and validates the preservation hashes, locale contract, copy slots, legal rules, store buttons, metadata, schema, screenshot paths and dimensions, image loading, CJK fonts, sitemap, and robots file.

Rendered QA covers every locale at 1440 by 1000 and 390 by 844. The final measurements confirm:

- correct locale and selected route on all 22 renders
- hero screenshot loaded at the correct 1564:720 aspect ratio
- 44 px locale selector touch target
- original 50 px and 56 px store badge heights
- no user-scrollable horizontal overflow
- fonts loaded, including CJK fonts with the original serif brand mark retained
- localized contact feedback and locale navigation working
- zero console errors

Evidence is stored in `docs/qa/` and the asset provenance record is `docs/dc5-assets.json`.

## Intentional constraints

- The root page and its mobile image-first hero hierarchy remain untouched. On short mobile screens the store CTA remains below the first fold, matching the protected existing design.
- No skip-to-content link was added because that would alter the shared page structure. This can be considered later as a separately approved accessibility change.
- Host-root crawler policy lives in the user Pages repository. The landing sitemap is registered there as part of the deployment workflow.
