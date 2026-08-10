import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

import {
  COPY_FIELD_COUNT,
  PUBLISHED_LOCALES,
  SITE_BASE_PATH,
  SITE_ORIGIN,
  content,
} from '../src/locales.mjs';
import {
  assertBaseline,
  escapeHtml,
  extractLocalizedPairs,
  pngSize,
  visibleText,
} from './lib.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const routeTags = PUBLISHED_LOCALES.map((locale) => locale.tag);
const sceneCounts = { ask: 2, tone: 1, answer: 1, journal: 1, share: 1, daybreak: 1 };

function count(haystack, needle) {
  return haystack.split(needle).length - 1;
}

function requireText(html, value, label) {
  assert(html.includes(value), `Missing ${label}: ${value}`);
}

function routeUrl(locale) {
  return `${SITE_ORIGIN}${SITE_BASE_PATH}/${locale.route}/`;
}

assertBaseline(root);
const source = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const rootBehavior = fs.readFileSync(path.join(root, 'behavior.js'), 'utf8');
const localizedCss = fs.readFileSync(path.join(root, 'localized.css'), 'utf8');
requireText(localizedCss, '.device img { height: auto; }', 'responsive screenshot height override');
requireText(localizedCss, 'min-height: 44px;', 'locale selector touch target');
requireText(localizedCss, 'html[lang="ja"] .brand', 'Japanese brand typography override');
requireText(localizedCss, 'html[lang="ko"] .brand', 'Korean brand typography override');
const sourcePairs = extractLocalizedPairs(source);
assert.equal(sourcePairs.filter((pair) => !pair.isShot).length, COPY_FIELD_COUNT, 'Root copy-pair contract changed');
assert.equal(sourcePairs.filter((pair) => pair.isShot).length, 7, 'Root screenshot-pair contract changed');
requireText(source, '<script src="behavior.js?v=c4bd523c"></script>', 'cache-busted root behavior');

function legacyRedirect(href) {
  const sourceUrl = new URL(href);
  let redirectedTo = null;
  const location = {
    href: sourceUrl.href,
    search: sourceUrl.search,
    pathname: sourceUrl.pathname,
    hash: sourceUrl.hash,
    replace(value) { redirectedTo = value; },
  };
  vm.runInNewContext(rootBehavior, {
    URL,
    URLSearchParams,
    document: {
      documentElement: { dataset: { appSlug: 'dear-cosmos', langs: 'en,es' } },
      addEventListener() {},
    },
    navigator: { language: 'en' },
    window: { location },
  });
  return redirectedTo;
}

assert.equal(
  legacyRedirect('https://armandojimenez.dev/dear-cosmos/?lang=es'),
  'https://armandojimenez.dev/dear-cosmos/es/',
  'Legacy Spanish query must migrate to the Spanish route',
);
assert.equal(
  legacyRedirect('https://armandojimenez.dev/dear-cosmos/?lang=pt-BR&utm_source=legacy#proof'),
  'https://armandojimenez.dev/dear-cosmos/pt-br/?utm_source=legacy#proof',
  'Legacy locale migration must preserve unrelated query parameters and fragments',
);
assert.equal(
  legacyRedirect('https://armandojimenez.dev/dear-cosmos/?lang=fr-CA'),
  'https://armandojimenez.dev/dear-cosmos/fr/',
  'Regional language tags must migrate to the matching published app locale',
);
assert.equal(legacyRedirect('https://armandojimenez.dev/dear-cosmos/?lang=xx'), null, 'Unsupported legacy locale must not redirect');
assert.equal(legacyRedirect('https://armandojimenez.dev/dear-cosmos/'), null, 'Bare root must remain the canonical default page');

assert(!/navigator\.languages?|localStorage|sessionStorage/.test(fs.readFileSync(path.join(root, 'route-behavior.js'), 'utf8')), 'Route behavior must not detect or persist a locale');

for (const locale of PUBLISHED_LOCALES) {
  const copy = content[locale.tag];
  const routePath = path.join(root, locale.route, 'index.html');
  assert(fs.existsSync(routePath), `Missing route: ${locale.route}/`);
  const html = fs.readFileSync(routePath, 'utf8');
  const canonical = routeUrl(locale);

  requireText(html, `<html lang="${locale.tag}"`, `${locale.tag} html language`);
  requireText(html, `<title>${escapeHtml(copy.metaTitle)}</title>`, `${locale.tag} title`);
  requireText(html, `<meta name="description" content="${escapeHtml(copy.metaDescription)}">`, `${locale.tag} description`);
  assert(copy.metaTitle.length <= 60, `${locale.tag} title exceeds 60 characters`);
  assert(copy.metaTitle.toLocaleLowerCase(locale.tag).startsWith(copy.seoTerms[0].toLocaleLowerCase(locale.tag)), `${locale.tag} title must lead with its primary SEO phrase`);
  if (!['ja', 'ko'].includes(locale.tag)) {
    assert(copy.metaDescription.length >= 140 && copy.metaDescription.length <= 160, `${locale.tag} description should be 140-160 characters`);
  }
  requireText(html, `<link rel="canonical" href="${canonical}">`, `${locale.tag} canonical`);
  requireText(html, `<meta property="og:locale" content="${locale.ogLocale}">`, `${locale.tag} OG locale`);
  requireText(html, '<meta property="og:image:width" content="1024">', `${locale.tag} OG width`);
  requireText(html, '<meta property="og:image:height" content="500">', `${locale.tag} OG height`);
  requireText(html, '<meta name="robots" content="index,follow,max-image-preview:large">', `${locale.tag} robots meta`);
  assert.equal(count(html, 'rel="alternate" hreflang='), 12, `${locale.tag} must expose 11 reciprocal locales plus x-default`);
  for (const alternate of PUBLISHED_LOCALES) {
    requireText(html, `<link rel="alternate" hreflang="${alternate.tag}" href="${routeUrl(alternate)}">`, `${locale.tag} -> ${alternate.tag} alternate`);
  }
  requireText(html, `<link rel="alternate" hreflang="x-default" href="${SITE_ORIGIN}${SITE_BASE_PATH}/">`, `${locale.tag} x-default`);

  assert(!/\blang-(?:en|es)\b/.test(html), `${locale.tag} route still contains bilingual presentation wrappers`);
  requireText(html, '<script src="../route-behavior.js"></script>', `${locale.tag} route behavior`);
  assert(!html.includes('<script src="behavior.js"></script>'), `${locale.tag} route loaded root bilingual behavior`);

  assert.equal(count(html, `href="${copy.store.apple}"`), 2, `${locale.tag} Apple links changed`);
  assert.equal(count(html, `href="${copy.store.google}"`), 2, `${locale.tag} Google links changed`);
  assert.equal(count(html, 'src="../assets/app-store-badge.svg"'), 2, `${locale.tag} Apple badges changed`);
  assert.equal(count(html, 'src="../assets/google-play-badge.svg"'), 2, `${locale.tag} Google badges changed`);
  assert.equal(count(html, 'class="store-badge"'), 4, `${locale.tag} store button structure changed`);
  assert.equal(count(html, '<img src="../assets/app-store-badge.svg" alt="Download on the App Store" height="50">'), 1, `${locale.tag} hero Apple badge markup changed`);
  assert.equal(count(html, '<img src="../assets/google-play-badge.svg" alt="Get it on Google Play" height="50">'), 1, `${locale.tag} hero Google badge markup changed`);
  assert.equal(count(html, '<img src="../assets/app-store-badge.svg" alt="Download on the App Store" height="56">'), 1, `${locale.tag} CTA Apple badge markup changed`);
  assert.equal(count(html, '<img src="../assets/google-play-badge.svg" alt="Get it on Google Play" height="56">'), 1, `${locale.tag} CTA Google badge markup changed`);

  assert.equal(count(html, 'data-locale-select'), 2, `${locale.tag} should have route selectors in nav and footer`);
  assert.equal(count(html, '<option value='), PUBLISHED_LOCALES.length * 2, `${locale.tag} route selector is incomplete`);
  assert.equal(count(html, 'class="locale-links"'), 1, `${locale.tag} footer locale list is missing`);
  for (const tag of routeTags) requireText(html, `hreflang="${tag}"`, `${locale.tag} locale link ${tag}`);
  assert.equal(count(html, 'aria-current="page"'), 1, `${locale.tag} current-language marker`);

  assert.equal(count(html, `href="${copy.legal.privacyUrl}"`), 1, `${locale.tag} privacy fallback`);
  assert.equal(count(html, `href="${copy.legal.termsUrl}"`), 1, `${locale.tag} terms fallback`);
  if (locale.tag === 'es') {
    requireText(html, 'privacy-policy-es.html', 'Spanish privacy policy');
    requireText(html, 'terms-es.html', 'Spanish terms');
  } else {
    assert(!html.includes('privacy-policy-es.html'), `${locale.tag} must use the English privacy fallback`);
    assert(!html.includes('terms-es.html'), `${locale.tag} must use the English terms fallback`);
  }

  const ldMatch = html.match(/<script type="application\/ld\+json">\s*([\s\S]*?)\s*<\/script>/);
  assert(ldMatch, `${locale.tag} JSON-LD missing`);
  const ld = JSON.parse(ldMatch[1]);
  assert.equal(ld['@type'], 'MobileApplication', `${locale.tag} schema type`);
  assert.equal(ld['@id'], `${canonical}#app`, `${locale.tag} schema identity`);
  assert.equal(ld.inLanguage, locale.tag, `${locale.tag} schema language`);
  assert.equal(ld.url, canonical, `${locale.tag} schema URL`);
  assert.deepEqual(ld.downloadUrl, [copy.store.apple, copy.store.google], `${locale.tag} schema store links`);
  assert.equal(ld.offers.price, '0', `${locale.tag} schema free offer`);
  assert.equal(ld.screenshot.length, Object.keys(sceneCounts).length, `${locale.tag} schema screenshot count`);

  assert.equal(count(html, '<h1'), 1, `${locale.tag} must have exactly one h1`);
  assert.equal(count(html, '<title>'), 1, `${locale.tag} must have exactly one title`);
  requireText(html, `<link rel="preload" as="image" href="../assets/screenshots/${locale.assetLocale}/ask.png" fetchpriority="high">`, `${locale.tag} hero preload`);

  for (const [scene, expectedCount] of Object.entries(sceneCounts)) {
    const relative = `../assets/screenshots/${locale.assetLocale}/${scene}.png`;
    assert.equal(count(html, `src="${relative}"`), expectedCount, `${locale.tag} ${scene} screenshot selection`);
    const dimensions = pngSize(path.join(root, 'assets/screenshots', locale.assetLocale, `${scene}.png`));
    assert.deepEqual(dimensions, { width: 720, height: 1564 }, `${locale.tag} ${scene} dimensions`);
  }
  assert.equal(count(html, 'class="shot"'), 7, `${locale.tag} device screenshot count`);
  const screenshotImages = [...html.matchAll(/<img\b[^>]*\bsrc="\.\.\/assets\/screenshots\/[^"]+"[^>]*>/g)].map((match) => match[0]);
  assert.equal(screenshotImages.length, 7, `${locale.tag} screenshot image count`);
  for (const [index, image] of screenshotImages.entries()) {
    requireText(image, 'width="720" height="1564"', `${locale.tag} screenshot dimensions`);
    requireText(image, 'decoding="async"', `${locale.tag} screenshot async decoding`);
    if (index === 0) {
      requireText(image, 'loading="eager"', `${locale.tag} hero screenshot eager loading`);
      requireText(image, 'fetchpriority="high"', `${locale.tag} hero screenshot priority`);
    } else {
      requireText(image, 'loading="lazy"', `${locale.tag} deferred screenshot loading`);
    }
  }

  if (!['en', 'es'].includes(locale.tag)) {
    assert.equal(copy.copy.length, COPY_FIELD_COUNT, `${locale.tag} copy count`);
    for (const value of copy.copy) requireText(html, `<span>${value}</span>`, `${locale.tag} localized copy`);
    for (const [scene, alt] of Object.entries(copy.alts)) {
      requireText(html, `alt="${escapeHtml(alt)}"`, `${locale.tag} ${scene} alt`);
    }
    const ogSize = pngSize(path.join(root, 'assets/og', `${locale.assetLocale}.png`));
    assert.deepEqual(ogSize, { width: 1024, height: 500 }, `${locale.tag} OG dimensions`);
  } else {
    let protectedShotIndex = 0;
    for (const pair of sourcePairs) {
      let expected = locale.tag === 'en' ? pair.enInner : pair.esInner;
      expected = expected.replace(/(href|src)="assets\//g, '$1="../assets/');
      if (pair.isShot) {
        const loading = protectedShotIndex === 0
          ? ' loading="eager" fetchpriority="high"'
          : ' loading="lazy"';
        expected = expected.replace(/<img\b([^>]*)>/, `<img$1 width="720" height="1564"${loading} decoding="async">`);
        protectedShotIndex += 1;
      }
      const wrapper = pair.isShot ? `<span class="shot">${expected}</span>` : `<span>${expected}</span>`;
      requireText(html, wrapper, `${locale.tag} protected root content`);
    }
  }

  const searchable = `${visibleText(html)} ${copy.metaTitle} ${copy.metaDescription}`.toLocaleLowerCase(locale.tag);
  for (const term of copy.seoTerms.slice(0, 2)) {
    assert(searchable.includes(term.toLocaleLowerCase(locale.tag)), `${locale.tag} misses approved SEO phrase: ${term}`);
  }
  assert(!/\b(?:todo|placeholder|lorem ipsum)\b/i.test(html), `${locale.tag} contains placeholder copy`);
  assert(!visibleText(html).includes('—'), `${locale.tag} contains an em dash`);

  if (['ja', 'ko'].includes(locale.tag)) {
    requireText(html, `family=Noto+Sans+${locale.tag === 'ja' ? 'JP' : 'KR'}`, `${locale.tag} CJK font`);
  }
}

const sitemap = fs.readFileSync(path.join(root, 'sitemap.xml'), 'utf8');
assert.equal(count(sitemap, '<url>'), PUBLISHED_LOCALES.length + 1, 'Sitemap route count');
for (const locale of PUBLISHED_LOCALES) requireText(sitemap, `<loc>${routeUrl(locale)}</loc>`, `sitemap ${locale.tag}`);
requireText(sitemap, `<loc>${SITE_ORIGIN}${SITE_BASE_PATH}/</loc>`, 'sitemap root');
requireText(fs.readFileSync(path.join(root, 'robots.txt'), 'utf8'), `Sitemap: ${SITE_ORIGIN}${SITE_BASE_PATH}/sitemap.xml`, 'robots sitemap');

assert(fs.existsSync(path.join(root, 'docs/dc5-assets.json')), 'DC5 asset audit is missing');
console.log(`Validated protected root plus ${PUBLISHED_LOCALES.length} localized routes.`);
