import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

const require = createRequire(import.meta.url);
const distDir = path.resolve(process.argv[2] || 'dist');

if (!fs.existsSync(distDir)) {
  throw new Error(`Build directory not found: ${distDir}`);
}

// 1. Remove any source maps so original source code is never shipped in APK
function removeSourceMaps(dir) {
  let removed = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      removed += removeSourceMaps(full);
    } else if (entry.name.endsWith('.map')) {
      fs.unlinkSync(full);
      removed++;
    }
  }
  return removed;
}

const removedMaps = removeSourceMaps(distDir);
if (removedMaps > 0) {
  console.log(`Removed ${removedMaps} source map file(s) from ${distDir}`);
}

// 2. Obfuscate compiled JS bundles with safe, WebView-compatible settings
const assetsDir = path.join(distDir, 'assets');
if (!fs.existsSync(assetsDir)) {
  console.log('No dist/assets directory found; skipping JS obfuscation.');
  process.exit(0);
}

const JavaScriptObfuscator = require('javascript-obfuscator');

const jsFiles = fs
  .readdirSync(assetsDir)
  .filter((name) => name.endsWith('.js'))
  .map((name) => path.join(assetsDir, name));

for (const file of jsFiles) {
  const before = fs.readFileSync(file, 'utf8');
  const result = JavaScriptObfuscator.obfuscate(before, {
    compact: true,
    controlFlowFlattening: false,
    deadCodeInjection: false,
    debugProtection: false,
    disableConsoleOutput: false,
    identifierNamesGenerator: 'hexadecimal',
    log: false,
    numbersToExpressions: false,
    renameGlobals: false,
    reservedNames: [
      '^Capacitor',
      '^__lentera',
      '^AdzanAlarm',
      '^LocalNotifications',
      '^Notification',
      '^serviceWorker',
    ],
    selfDefending: false,
    simplify: true,
    splitStrings: false,
    stringArray: true,
    stringArrayCallsTransform: true,
    stringArrayCallsTransformThreshold: 0.5,
    stringArrayEncoding: ['base64'],
    stringArrayIndexShift: true,
    stringArrayRotate: true,
    stringArrayShuffle: true,
    stringArrayThreshold: 0.75,
    target: 'browser',
    transformObjectKeys: false,
    unicodeEscapeSequence: false,
  });

  const obfuscated = result.getObfuscatedCode();
  fs.writeFileSync(file, obfuscated, 'utf8');
  const beforeKB = (Buffer.byteLength(before, 'utf8') / 1024).toFixed(1);
  const afterKB = (Buffer.byteLength(obfuscated, 'utf8') / 1024).toFixed(1);
  console.log(`Obfuscated ${path.basename(file)}: ${beforeKB} KB -> ${afterKB} KB`);
}
