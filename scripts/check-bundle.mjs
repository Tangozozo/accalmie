import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const DIST_DIR = path.resolve(process.cwd(), 'dist');
const DIST_ASSETS = path.join(DIST_DIR, 'assets');
const INDEX_HTML = path.join(DIST_DIR, 'index.html');
const INITIAL_GZIP_LIMIT_KB = 165;

if (!fs.existsSync(DIST_ASSETS) || !fs.existsSync(INDEX_HTML)) {
  console.error('dist/ introuvable. Lancez npm run build avant check-bundle.');
  process.exit(1);
}

const files = fs.readdirSync(DIST_ASSETS);
const forbidden = files.filter((f) => /html2canvas|recharts/i.test(f));
if (forbidden.length > 0) {
  console.error(`Dépendances exclues présentes dans dist/assets : ${forbidden.join(', ')}`);
  process.exit(1);
}

// Chunks effectivement chargés dès l'ouverture de index.html (hors routes lazy et 3D)
const html = fs.readFileSync(INDEX_HTML, 'utf8');
const initialAssets = new Set();
for (const match of html.matchAll(/(?:src|href)="[^"]*\/assets\/([^"?#]+)"/g)) {
  if (match[1]) {
    initialAssets.add(match[1]);
  }
}

let initialGzipBytes = 0;
const report = [];

for (const file of files) {
  if (!file.endsWith('.js') && !file.endsWith('.css')) continue;
  const content = fs.readFileSync(path.join(DIST_ASSETS, file));
  const gzipBytes = zlib.gzipSync(content).length;
  const isInitial = initialAssets.has(file);
  if (isInitial) {
    initialGzipBytes += gzipBytes;
  }
  report.push({ file, gzipKb: (gzipBytes / 1024).toFixed(2), initial: isInitial });
}

const initialGzipKb = initialGzipBytes / 1024;
console.log('Budget de performance (dist/assets) :');
for (const row of report.sort((a, b) => Number(b.gzipKb) - Number(a.gzipKb))) {
  console.log(`  ${row.initial ? '[init]' : '[lazy]'} ${row.file} : ${row.gzipKb} kB gzip`);
}
console.log(
  `Total premier chargement (hors 3D/lazy) : ${initialGzipKb.toFixed(2)} kB gzip (limite ${INITIAL_GZIP_LIMIT_KB} kB)`,
);

if (initialGzipKb > INITIAL_GZIP_LIMIT_KB) {
  console.error(`Budget dépassé : ${initialGzipKb.toFixed(2)} kB > ${INITIAL_GZIP_LIMIT_KB} kB`);
  process.exit(1);
}
