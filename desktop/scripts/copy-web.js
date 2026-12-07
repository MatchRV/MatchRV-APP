'use strict';

const fs = require('node:fs');
const path = require('node:path');

const src = path.resolve(__dirname, '..', '..', 'mobile', 'dist');
const dst = path.resolve(__dirname, '..', 'web');

if (!fs.existsSync(src)) {
  console.error(`[copy-web] Expected Expo web export at ${src}, but it does not exist.`);
  process.exit(1);
}

fs.rmSync(dst, { recursive: true, force: true });
fs.cpSync(src, dst, { recursive: true });
console.log(`[copy-web] Copied ${src} -> ${dst}`);
