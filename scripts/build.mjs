import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  COPY_FIELD_COUNT,
  PUBLISHED_LOCALES,
  SITE_BASE_PATH,
  SITE_ORIGIN,
  content,
} from '../src/locales.mjs';
import {
  BASELINE_HASHES,
  assertBaseline,
  escapeHtml,
  escapeXml,
  extractLocalizedPairs,
  pngSize,
  sha256,
} from './lib.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const appRoot = process.env.DEAR_COSMOS_APP_ROOT
  ? path.resolve(process.env.DEAR_COSMOS_APP_ROOT)
  : path.resolve(root, '../../vibe/dear_cosmos');
const scenes = ['ask', 'tone', 'answer', 'journal', 'share', 'ask', 'daybreak'];
const uniqueScenes = ['ask', 'tone', 'answer', 'journal', 'share', 'daybreak'];

function routeUrl(locale) {
  return `${SITE_ORIGIN}${SITE_BASE_PATH}/${locale.route}/`;
}

function languageOptions(current) {
  return PUBLISHED_LOCALES.map((locale) => {
    const selected = locale.tag === current.tag ? ' selected' : '';
    return `          <option value="${escapeHtml(locale.tag)}" data-url="../${locale.route}/"${selected}>${escapeHtml(locale.label)}</option>`;
  }).join('\n');
}

function languageControl(locale) {
  return `<div class="locale-control">
        <select class="locale-select" data-locale-select aria-label="${escapeHtml(content[locale.tag].languageLabel)}">
${languageOptions(locale)}
        </select>
      </div>`;
}

function footerLocaleLinks(current) {
  const links = PUBLISHED_LOCALES.map((locale) => {
    const currentPage = locale.tag === current.tag ? ' aria-current="page"' : '';
    return `<a href="../${locale.route}/" hreflang="${locale.tag}" lang="${locale.tag}"${currentPage}>${escapeHtml(locale.label)}</a>`;
  });
  return `<div class="locale-links" aria-label="${escapeHtml(content[current.tag].languageLabel)}">${links.join('')}</div>`;
}

function headFor(locale) {
  const copy = content[locale.tag];
  const canonical = routeUrl(locale);
  const imagePath = ['en', 'es'].includes(locale.tag)
    ? `${SITE_ORIGIN}${SITE_BASE_PATH}/assets/og-image.png`
    : `${SITE_ORIGIN}${SITE_BASE_PATH}/assets/og/${locale.assetLocale}.png`;
  const screenshots = uniqueScenes.map(
    (scene) => `${SITE_ORIGIN}${SITE_BASE_PATH}/assets/screenshots/${locale.assetLocale}/${scene}.png`,
  );
  const alternates = PUBLISHED_LOCALES
    .map((entry) => `  <link rel="alternate" hreflang="${entry.tag}" href="${routeUrl(entry)}">`)
    .concat(`  <link rel="alternate" hreflang="x-default" href="${SITE_ORIGIN}${SITE_BASE_PATH}/">`)
    .join('\n');
  const ogAlternates = PUBLISHED_LOCALES
    .filter((entry) => entry.tag !== locale.tag)
    .map((entry) => `  <meta property="og:locale:alternate" content="${entry.ogLocale}">`)
    .join('\n');
  const cjkFamily = locale.tag === 'ja'
    ? '&amp;family=Noto+Sans+JP:wght@400;500;600;700'
    : locale.tag === 'ko'
      ? '&amp;family=Noto+Sans+KR:wght@400;500;600;700'
      : '';
  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'MobileApplication',
    '@id': `${canonical}#app`,
    name: 'Dear Cosmos',
    description: copy.metaDescription,
    url: canonical,
    applicationCategory: 'LifestyleApplication',
    operatingSystem: 'iOS, Android',
    inLanguage: locale.tag,
    image: imagePath,
    screenshot: screenshots,
    downloadUrl: [copy.store.apple, copy.store.google],
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'USD',
      category: 'Free with in-app purchases',
    },
    author: { '@type': 'Person', name: 'Armando Jimenez' },
  };

  return `<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(copy.metaTitle)}</title>
  <meta name="description" content="${escapeHtml(copy.metaDescription)}">
  <meta name="robots" content="index,follow,max-image-preview:large">
  <link rel="canonical" href="${canonical}">
${alternates}
  <meta name="theme-color" content="#05060d">

  <meta name="apple-itunes-app" content="app-id=6785264799">

  <meta property="og:title" content="${escapeHtml(copy.metaTitle)}">
  <meta property="og:description" content="${escapeHtml(copy.ogDescription)}">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="Dear Cosmos">
  <meta property="og:locale" content="${locale.ogLocale}">
${ogAlternates}
  <meta property="og:url" content="${canonical}">
  <meta property="og:image" content="${imagePath}">
  <meta property="og:image:width" content="1024">
  <meta property="og:image:height" content="500">
  <meta property="og:image:alt" content="${escapeHtml(copy.ogImageAlt)}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeHtml(copy.metaTitle)}">
  <meta name="twitter:description" content="${escapeHtml(copy.ogDescription)}">
  <meta name="twitter:image" content="${imagePath}">
  <meta name="twitter:image:alt" content="${escapeHtml(copy.ogImageAlt)}">

  <link rel="icon" type="image/png" href="../assets/icon.png">
  <link rel="apple-touch-icon" href="../assets/icon.png">
  <link rel="preload" as="image" href="../assets/screenshots/${locale.assetLocale}/ask.png" fetchpriority="high">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;1,400;1,500&amp;family=Hanken+Grotesk:wght@400;500;600;700${cjkFamily}&amp;display=swap" rel="stylesheet">
  <link rel="stylesheet" href="../styles.css">
  <link rel="stylesheet" href="../localized.css">

  <script type="application/ld+json">
${JSON.stringify(structuredData, null, 2)}
  </script>
</head>`;
}

function localizeTemplate(source, locale) {
  const copy = content[locale.tag];
  let html = source
    .replace(/(href|src)="assets\//g, '$1="../assets/')
    .replace('<link rel="stylesheet" href="styles.css">', '<link rel="stylesheet" href="../styles.css">')
    .replace('<script src="behavior.js?v=c4bd523c"></script>', '<script src="../route-behavior.js"></script>');

  const pairs = extractLocalizedPairs(html);
  const copyPairs = pairs.filter((pair) => !pair.isShot);
  const shotPairs = pairs.filter((pair) => pair.isShot);
  if (copyPairs.length !== COPY_FIELD_COUNT || shotPairs.length !== scenes.length) {
    throw new Error(`Template pair contract changed: ${copyPairs.length} copy and ${shotPairs.length} screenshot pairs`);
  }
  if (!['en', 'es'].includes(locale.tag) && copy.copy.length !== COPY_FIELD_COUNT) {
    throw new Error(`${locale.tag} has ${copy.copy.length} copy fields; expected ${COPY_FIELD_COUNT}`);
  }

  let copyIndex = 0;
  let shotIndex = 0;
  const replacements = pairs.map((pair) => {
    let value;
    if (pair.isShot) {
      if (locale.tag === 'en') value = pair.enInner;
      else if (locale.tag === 'es') value = pair.esInner;
      else {
        const scene = scenes[shotIndex];
        value = `<img src="../assets/screenshots/${locale.assetLocale}/${scene}.png" alt="${escapeHtml(copy.alts[scene])}">`;
      }
      shotIndex += 1;
      return { ...pair, value: `<span class="shot">${value}</span>` };
    }

    if (locale.tag === 'en') value = pair.enInner;
    else if (locale.tag === 'es') value = pair.esInner;
    else value = copy.copy[copyIndex];
    copyIndex += 1;
    return { ...pair, value: `<span>${value}</span>` };
  });

  for (const replacement of replacements.reverse()) {
    html = html.slice(0, replacement.start) + replacement.value + html.slice(replacement.end);
  }

  let screenshotIndex = 0;
  html = html.replace(/<img\b([^>]*\bsrc="\.\.\/assets\/screenshots\/[^"]+"[^>]*)>/g, (_match, attributes) => {
    const loading = screenshotIndex === 0
      ? ' loading="eager" fetchpriority="high"'
      : ' loading="lazy"';
    screenshotIndex += 1;
    return `<img${attributes} width="720" height="1564"${loading} decoding="async">`;
  });

  html = html
    .replace(/<html\b[^>]*>/, `<html lang="${locale.tag}" data-app-slug="dear-cosmos" data-langs="${PUBLISHED_LOCALES.map((entry) => entry.tag).join(',')}" data-copied-message="${escapeHtml(copy.contactCopied)}">`)
    .replace(/<head>[\s\S]*?<\/head>/, headFor(locale))
    .replace(/<div class="lang-toggle" role="group" aria-label="Language">[\s\S]*?<\/div>/g, languageControl(locale));

  const privacyAnchor = /<a href="https:\/\/armandojimenez\.dev\/apps\/dear-cosmos\/privacy-policy(?:-es)?\.html" target="_blank" rel="noopener">([\s\S]*?)<\/a>/;
  const privacyMatch = html.match(privacyAnchor);
  if (!privacyMatch) throw new Error(`Could not find privacy link for ${locale.tag}`);
  html = html.replace(
    privacyAnchor,
    `<a href="${copy.legal.privacyUrl}" target="_blank" rel="noopener">${privacyMatch[1]}</a>\n        <a href="${copy.legal.termsUrl}" target="_blank" rel="noopener"><span>${escapeHtml(copy.termsLabel)}</span></a>`,
  );

  const footerEnd = /(\s*<\/div>\s*<p class="copyright">)/;
  const footerStart = html.indexOf('<div class="footer-links">');
  const copyrightStart = html.indexOf('<p class="copyright">', footerStart);
  if (footerStart < 0 || copyrightStart < 0) throw new Error(`Could not find footer for ${locale.tag}`);
  const closingBeforeCopyright = html.lastIndexOf('</div>', copyrightStart);
  html = html.slice(0, closingBeforeCopyright)
    + `  ${footerLocaleLinks(locale)}\n      `
    + html.slice(closingBeforeCopyright);

  if (!footerEnd.test(html.slice(footerStart))) throw new Error(`Malformed footer for ${locale.tag}`);
  return html;
}

function buildSitemap() {
  const urls = [
    { loc: `${SITE_ORIGIN}${SITE_BASE_PATH}/`, priority: '1.0' },
    ...PUBLISHED_LOCALES.map((locale) => ({ loc: routeUrl(locale), priority: '0.9' })),
  ];
  const alternates = PUBLISHED_LOCALES
    .map((locale) => `    <xhtml:link rel="alternate" hreflang="${locale.tag}" href="${escapeXml(routeUrl(locale))}"/>`)
    .concat(`    <xhtml:link rel="alternate" hreflang="x-default" href="${escapeXml(`${SITE_ORIGIN}${SITE_BASE_PATH}/`)}"/>`)
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${urls.map((entry) => `  <url>
    <loc>${escapeXml(entry.loc)}</loc>
    <lastmod>2026-08-09</lastmod>
${alternates}
    <priority>${entry.priority}</priority>
  </url>`).join('\n')}
</urlset>
`;
}

function validateAssets() {
  const result = {};
  for (const locale of PUBLISHED_LOCALES) {
    result[locale.tag] = { screenshots: {}, og: null };
    for (const scene of uniqueScenes) {
      const relativePath = `assets/screenshots/${locale.assetLocale}/${scene}.png`;
      const absolutePath = path.join(root, relativePath);
      if (!fs.existsSync(absolutePath)) throw new Error(`Missing screenshot: ${relativePath}`);
      const size = pngSize(absolutePath);
      if (size.width !== 720 || size.height !== 1564) {
        throw new Error(`${relativePath} is ${size.width}x${size.height}; expected 720x1564`);
      }
      result[locale.tag].screenshots[scene] = { path: relativePath, ...size, sha256: sha256(absolutePath) };
    }
    if (!['en', 'es'].includes(locale.tag)) {
      const relativePath = `assets/og/${locale.assetLocale}.png`;
      const absolutePath = path.join(root, relativePath);
      if (!fs.existsSync(absolutePath)) throw new Error(`Missing OG image: ${relativePath}`);
      const size = pngSize(absolutePath);
      if (size.width !== 1024 || size.height !== 500) {
        throw new Error(`${relativePath} is ${size.width}x${size.height}; expected 1024x500`);
      }
      result[locale.tag].og = { path: relativePath, ...size, sha256: sha256(absolutePath) };
    }
  }
  return result;
}

assertBaseline(root);
const assetAudit = validateAssets();
const source = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
for (const locale of PUBLISHED_LOCALES) {
  const destination = path.join(root, locale.route);
  fs.mkdirSync(destination, { recursive: true });
  fs.writeFileSync(path.join(destination, 'index.html'), localizeTemplate(source, locale));
}

fs.writeFileSync(path.join(root, 'sitemap.xml'), buildSitemap());
fs.writeFileSync(
  path.join(root, 'robots.txt'),
  `User-agent: *\nAllow: /\n\nSitemap: ${SITE_ORIGIN}${SITE_BASE_PATH}/sitemap.xml\n`,
);

const dc5ValidationPath = path.join(appRoot, 'l10n-pipeline/dc5/validation.json');
const dc5Validation = fs.existsSync(dc5ValidationPath)
  ? { path: dc5ValidationPath, sha256: sha256(dc5ValidationPath), data: JSON.parse(fs.readFileSync(dc5ValidationPath, 'utf8')) }
  : { path: dc5ValidationPath, missing: true };
fs.mkdirSync(path.join(root, 'docs'), { recursive: true });
fs.writeFileSync(path.join(root, 'docs/dc5-assets.json'), `${JSON.stringify({
  generatedAt: '2026-08-09',
  protectedBaseline: BASELINE_HASHES,
  dc5Validation,
  assets: assetAudit,
}, null, 2)}\n`);

console.log(`Built ${PUBLISHED_LOCALES.length} locale routes from the protected EN/ES page.`);
