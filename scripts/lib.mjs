import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export const BASELINE_HASHES = {
  'index.html': 'ffac4f970265209b91d5be0a331059f69b917de29e78d1102207e875e0c5567d',
  'styles.css': 'e26f6f5a6e6cb9a3ae812182845b620b6fe30795cddd5592cccae2694f5ee2f2',
  'behavior.js': 'c4bd523cd029c08a650533cdedff7819cce3b234e10580d235610408cf8b5f48',
  'assets/app-store-badge.svg': '25178aeef6eb6b83b96f5f2d004eda3bffbb37122de64afbaef7107b384a4132',
  'assets/google-play-badge.svg': '53407f55fb2ab5b0790b84927f142aaa6e76247ac52122dd528f9a0551db7619',
  'assets/icon.png': '921c49cbaaca03392c28d2293593a46454e0a9cd2739e191d9425831c6cb766e',
  'assets/og-image.png': 'd65ff324e8ab7919297ebb57c15e9e6ea4bff504a77bca44db0c6cd58eaf00b4',
  'assets/screenshots/en/answer.png': '97e94a2bc7c4fc6c6cd185d7e925bbcce07a7967196448e10952e4e736111ca4',
  'assets/screenshots/en/ask.png': '465935c29d8f858937a5a57403a83b2c26e1a1ae169f21c26244bc85df9a9edb',
  'assets/screenshots/en/daybreak.png': 'd524630eff921cacd8a30b40cfa433144fe094463104d697b8066865dc00e6aa',
  'assets/screenshots/en/journal.png': 'a06544291310f38a211f9dba6f4d3430cc9b1af277e564668a60fe38f8c5e9ad',
  'assets/screenshots/en/share.png': 'd005658cdfeeb4dc6d09bf15f033cc3e64e431155b343381224fb1f17b4545bc',
  'assets/screenshots/en/tone.png': '12a138d509711b8be0822f19d8e5bd8eba5ab72fc9d3e2b97cbf0573c99f3425',
  'assets/screenshots/es/answer.png': '2ab85f09d8d1334553c498434205f4b00f0aa94c042182b717dcdb5b2eeab0a6',
  'assets/screenshots/es/ask.png': 'eb89888eed81b38ed2ec8764e749b2f504f358a8cfd77d6b52850bc02e714ca3',
  'assets/screenshots/es/daybreak.png': 'bd6050284fbe2f771df19b27b1b08686666fa5eb3f5bd855a172d4fce98847ed',
  'assets/screenshots/es/journal.png': '4ee5da95d783e346f8ba6b3da28b407e688a9383344a8f330885e9eda46b8927',
  'assets/screenshots/es/share.png': '4862f34b4f01f11a48b4c9573b90d05c9c26f2935f5ca20d54cc2c996e07ec7c',
  'assets/screenshots/es/tone.png': '288fd7b4ee578e6033a37d225f8e7ce448eff210c7e8d323e3d55a4e2915f49a',
};

export function sha256(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

export function assertBaseline(root) {
  for (const [relativePath, expected] of Object.entries(BASELINE_HASHES)) {
    const absolutePath = path.join(root, relativePath);
    if (!fs.existsSync(absolutePath)) throw new Error(`Protected baseline file is missing: ${relativePath}`);
    const actual = sha256(absolutePath);
    if (actual !== expected) {
      throw new Error(`Protected baseline changed: ${relativePath}\nexpected ${expected}\nactual   ${actual}`);
    }
  }
}

export function pngSize(filePath) {
  const bytes = fs.readFileSync(filePath);
  if (bytes.length < 24 || bytes.toString('hex', 1, 4) !== '504e47') {
    throw new Error(`Not a PNG: ${filePath}`);
  }
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

export function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

export function escapeXml(value) {
  return escapeHtml(value).replaceAll("'", '&apos;');
}

function closingSpan(html, openStart) {
  const openEnd = html.indexOf('>', openStart);
  if (openEnd < 0) throw new Error('Unclosed opening span');
  const token = /<\/?span\b[^>]*>/gi;
  token.lastIndex = openEnd + 1;
  let depth = 1;
  let match;
  while ((match = token.exec(html))) {
    if (match[0].startsWith('</')) depth -= 1;
    else depth += 1;
    if (depth === 0) {
      return { start: match.index, end: token.lastIndex, innerStart: openEnd + 1 };
    }
  }
  throw new Error(`Unclosed span at byte ${openStart}`);
}

export function extractLocalizedPairs(html) {
  const pairs = [];
  const english = /<span\b[^>]*class="[^"]*\blang-en\b[^"]*"[^>]*>/gi;
  let match;
  while ((match = english.exec(html))) {
    const enOpen = match[0];
    const enClose = closingSpan(html, match.index);
    const remainder = html.slice(enClose.end);
    const spanishOpenMatch = remainder.match(/^\s*(<span\b[^>]*class="[^"]*\blang-es\b[^"]*"[^>]*>)/i);
    if (!spanishOpenMatch) {
      english.lastIndex = enClose.end;
      continue;
    }
    const esStart = enClose.end + spanishOpenMatch[0].indexOf('<span');
    const esClose = closingSpan(html, esStart);
    pairs.push({
      start: match.index,
      end: esClose.end,
      enInner: html.slice(enClose.innerStart, enClose.start),
      esInner: html.slice(html.indexOf('>', esStart) + 1, esClose.start),
      isShot: /\bshot\b/.test(enOpen),
    });
    english.lastIndex = esClose.end;
  }
  return pairs;
}

export function visibleText(html) {
  return html
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<script\b[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#(?:39|x27);/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}
