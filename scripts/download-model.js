#!/usr/bin/env node
/**
 * Downloads the open-source Shenava-Rizeh v1.6 streaming Persian Int8 model
 * (Apache-2.0, by Reza2kn) into `bundled-models/shenava-rizeh-v16-streaming/`
 * so `expo prebuild` bundles it directly into the offline Android APK.
 *
 * Usage:
 *   node scripts/download-model.js
 */
const fs = require('fs');
const path = require('path');

const BASE_URL =
  'https://huggingface.co/Reza2kn/Shenava-Rizeh-v1.6-sherpa-onnx/resolve/main';

const TARGET_DIR = path.join(
  __dirname,
  '..',
  'bundled-models',
  'shenava-rizeh-v16-streaming',
);

const FILES = [
  { name: 'encoder.int8.onnx', url: `${BASE_URL}/streaming/encoder.int8.onnx` },
  { name: 'decoder.int8.onnx', url: `${BASE_URL}/decoder.int8.onnx` },
  { name: 'joiner.int8.onnx', url: `${BASE_URL}/joiner.int8.onnx` },
  { name: 'tokens.txt', url: `${BASE_URL}/tokens.txt` },
];

async function downloadFile(url, dest) {
  const res = await fetch(url, { redirect: 'follow' });
  if (!res.ok) {
    throw new Error(`Failed to download ${url}: HTTP ${res.status}`);
  }
  const buf = Buffer.from(await res.arrayBuffer());
  fs.writeFileSync(dest, buf);
  const mb = (buf.length / (1024 * 1024)).toFixed(2);
  console.log(`  ✔ ${path.basename(dest)} (${mb} MB)`);
}

async function main() {
  fs.mkdirSync(TARGET_DIR, { recursive: true });
  console.log(`[nava] Checking offline Persian model in ${TARGET_DIR}`);

  for (const file of FILES) {
    const dest = path.join(TARGET_DIR, file.name);
    if (fs.existsSync(dest) && fs.statSync(dest).size > 1000) {
      const mb = (fs.statSync(dest).size / (1024 * 1024)).toFixed(2);
      console.log(`  • ${file.name} already present (${mb} MB), skipping`);
      continue;
    }
    console.log(`  ↓ Downloading ${file.name}...`);
    await downloadFile(file.url, dest);
  }

  console.log('[nava] Offline Persian model ready.');
}

main().catch((err) => {
  console.error('[nava] Model download failed:', err);
  process.exit(1);
});
