/**
 * Puts one version number on every script and style address (`?v=…`), so a browser
 * that still holds older files can never mix them with new ones.
 *
 * It also lists every module in index.html as a modulepreload, so the browser fetches
 * them all at once instead of one level of imports at a time.
 *
 *   node scripts/version.mjs          stamp a new version (run before each deploy)
 *   node scripts/version.mjs --check  list any address that lacks the current version
 */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = fileURLToPath(new URL('..', import.meta.url));

/** The version the site is stamped with now. */
export const currentVersion = (root = ROOT) =>
  /VERSION = '([^']+)'/.exec(readFileSync(join(root, 'src/version.js'), 'utf8'))?.[1];

// `from './x.js'`, `import './x.js'`, `import('./x.js')`, each with or without `?v=…`.
const JS_IMPORT = /((?:\bfrom|\bimport)\s*\(?\s*)(['"])(\.{1,2}\/[^'"?]+\.js)(\?v=[^'"]*)?\2/g;
// `src="src/…js"` and `href="src/…css"` in the page.
const HTML_REF = /((?:src|href)=")(src\/[^"?]+\.(?:js|css))(\?v=[^"]*)?(")/g;

const jsFiles = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
  const path = join(dir, entry.name);
  if (entry.isDirectory()) return jsFiles(path);
  return entry.name.endsWith('.js') ? [path] : [];
});

/** Every file to stamp, with its rewrite rule. */
const targets = (root) => [
  ...jsFiles(join(root, 'src')).map((file) => ({ file, pattern: JS_IMPORT, url: 3, tag: 4 })),
  { file: join(root, 'index.html'), pattern: HTML_REF, url: 2, tag: 3 },
];

/** Every module the page runs, starting at src/main.js, as paths like "src/main.js". */
export function moduleGraph(root = ROOT) {
  const seen = new Set();
  const visit = (file) => {
    const path = relative(root, file).split('\\').join('/');
    if (seen.has(path)) return;
    seen.add(path);
    for (const match of readFileSync(file, 'utf8').matchAll(JS_IMPORT)) visit(resolve(dirname(file), match[3]));
  };
  visit(join(root, 'src/main.js'));
  return [...seen].filter((path) => path !== 'src/main.js').sort();
}

const PRELOAD_BLOCK = /(<!-- modules:[^\n]*-->\n)[\s\S]*?[ \t]*<!-- \/modules -->/;

/** The modulepreload lines index.html should hold. */
const preloadLines = (root, version) =>
  moduleGraph(root).map((path) => `  <link rel="modulepreload" href="${path}?v=${version}">\n`).join('');

/** The modulepreload addresses index.html lists now. */
export const listedPreloads = (root = ROOT) =>
  [...readFileSync(join(root, 'index.html'), 'utf8').matchAll(/rel="modulepreload" href="([^"?]+)/g)].map((m) => m[1]).sort();

/** Addresses whose `?v=` is missing or not `version`, as "file: address". */
export function findUnversioned(root = ROOT, version = currentVersion(root)) {
  const wrong = [];
  for (const { file, pattern, url, tag } of targets(root)) {
    for (const match of readFileSync(file, 'utf8').matchAll(pattern)) {
      if (match[tag] !== `?v=${version}`) wrong.push(`${relative(root, file)}: ${match[url]}${match[tag] ?? ''}`);
    }
  }
  return wrong;
}

/** Writes `version` into src/version.js and every address. */
export function applyVersion(version, root = ROOT) {
  const versionFile = join(root, 'src/version.js');
  writeFileSync(versionFile, readFileSync(versionFile, 'utf8').replace(/VERSION = '[^']*'/, `VERSION = '${version}'`));
  for (const { file, pattern } of targets(root)) {
    const text = readFileSync(file, 'utf8');
    let next = file.endsWith('.html')
      ? text.replace(pattern, (_, head, address, _old, tail) => `${head}${address}?v=${version}${tail}`)
      : text.replace(pattern, (_, head, quote, address) => `${head}${quote}${address}?v=${version}${quote}`);
    if (file.endsWith('.html')) {
      next = next.replace(PRELOAD_BLOCK, (_, open) => `${open}${preloadLines(root, version)}  <!-- /modules -->`);
    }
    if (next !== text) writeFileSync(file, next);
  }
}

/** A new version: the date and time, like 202612142035. */
const stamp = (date = new Date()) => date.toISOString().replace(/\D/g, '').slice(0, 12);

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  if (process.argv.includes('--check')) {
    const wrong = findUnversioned();
    const missing = moduleGraph().filter((path) => !listedPreloads().includes(path));
    if (missing.length) wrong.push(...missing.map((path) => `index.html: no modulepreload for ${path}`));
    if (wrong.length) {
      console.error(`These addresses lack ?v=${currentVersion()}:\n${wrong.join('\n')}`);
      process.exit(1);
    }
    console.log(`Every address carries ?v=${currentVersion()}.`);
  } else {
    const version = process.argv[2] ?? stamp();
    applyVersion(version);
    console.log(`Stamped version ${version}. Commit the changed files.`);
  }
}
