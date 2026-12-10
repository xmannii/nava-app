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

/**
 * Exposes sherpa-onnx Java/Kotlin API classes (`com.k2fsa.sherpa.onnx.*`) as `api`
 * instead of private `implementation` so Nava's native Foreground Service
 * (`NavaLiveCaptionService.kt`) can call OnlineRecognizer directly without duplicating JARs.
 */
const libGradlePath = path.join(
  __dirname,
  '..',
  'node_modules',
  'react-native-sherpa-onnx',
  'android',
  'build.gradle'
);

if (fs.existsSync(libGradlePath)) {
  const gradleSrc = fs.readFileSync(libGradlePath, 'utf8');
  const target =
    "implementation fileTree(dir: sherpaOnnxClassesDir, include: '*.jar')";
  const replacement =
    "api fileTree(dir: sherpaOnnxClassesDir, include: '*.jar')";
  if (gradleSrc.includes(target)) {
    fs.writeFileSync(libGradlePath, gradleSrc.replace(target, replacement), 'utf8');
    console.log('[nava] Exposed sherpa-onnx classes.jar as api for native Foreground Service.');
  }
}
