const fs = require('fs');
const path = require('path');

/**
 * Patches react-native-sherpa-onnx's Android OnlineRecognizer helper so
 * transducer models leave `modelType = ""` instead of hardcoding `"zipformer"`.
 * That allows sherpa-onnx to auto-detect `zipformer2` (Shenava-Rizeh-v1.6),
 * `zipformer`, `conformer`, etc. from the ONNX encoder's own metadata.
 */
const helperPath = path.join(
  __dirname,
  '..',
  'node_modules',
  'react-native-sherpa-onnx',
  'android',
  'src',
  'main',
  'java',
  'com',
  'sherpaonnx',
  'SherpaOnnxOnlineSttHelper.kt'
);

if (fs.existsSync(helperPath)) {
  const src = fs.readFileSync(helperPath, 'utf8');
  if (src.includes('modelType = "zipformer"')) {
    const patched = src.replace('modelType = "zipformer"', 'modelType = ""');
    fs.writeFileSync(helperPath, patched, 'utf8');
    console.log('[nava] Patched SherpaOnnxOnlineSttHelper.kt for Zipformer2 auto-detection.');
  }
}
