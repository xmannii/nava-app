const {
  withAppBuildGradle,
  withDangerousMod,
} = require('expo/config-plugins');
const fs = require('fs');
const path = require('path');

const PROGUARD_MARKER = '# Nava sherpa-onnx & AndroidX keep rules';
const PROGUARD_RULES = `
${PROGUARD_MARKER}
-keep class com.k2fsa.sherpa.onnx.** { *; }
-keep class com.sherpaonnx.** { *; }
-keep class ir.nimruz.nava.** { *; }
-keep class * extends androidx.room.RoomDatabase { *; }
-keep class androidx.work.** { *; }
-keep class androidx.startup.** { *; }
-dontwarn com.k2fsa.sherpa.onnx.**
`;

const SIGNING_MARKER = '// Nava optional release keystore signing';
const RELEASE_SIGNING_BLOCK = `
        release {
            ${SIGNING_MARKER}
            if (System.getenv("NAVA_UPLOAD_STORE_FILE")) {
                storeFile file(System.getenv("NAVA_UPLOAD_STORE_FILE"))
                storePassword System.getenv("NAVA_UPLOAD_STORE_PASSWORD")
                keyAlias System.getenv("NAVA_UPLOAD_KEY_ALIAS")
                keyPassword System.getenv("NAVA_UPLOAD_KEY_PASSWORD")
            }
        }`;

module.exports = function withReleaseOptimization(config) {
  // 1. Add safe ProGuard keep rules for sherpa-onnx + AndroidX Room/WorkManager
  config = withDangerousMod(config, [
    'android',
    async (modConfig) => {
      const proguardPath = path.join(
        modConfig.modRequest.platformProjectRoot,
        'app',
        'proguard-rules.pro',
      );
      if (fs.existsSync(proguardPath)) {
        const content = fs.readFileSync(proguardPath, 'utf8');
        if (!content.includes(PROGUARD_MARKER)) {
          fs.writeFileSync(
            proguardPath,
            `${content.trimEnd()}\n${PROGUARD_RULES}`,
            'utf8',
          );
        }
      }
      return modConfig;
    },
  ]);

  // 2. Wire optional release keystore signing via env vars (falls back to debug for local dev)
  config = withAppBuildGradle(config, (modConfig) => {
    let contents = modConfig.modResults.contents;
    if (!contents.includes(SIGNING_MARKER)) {
      const debugSigningAnchor = `            keyPassword 'android'\n        }`;
      if (contents.includes(debugSigningAnchor)) {
        contents = contents.replace(
          debugSigningAnchor,
          `${debugSigningAnchor}${RELEASE_SIGNING_BLOCK}`,
        );
      }
      contents = contents.replace(
        /buildTypes\s*\{[\s\S]*?release\s*\{[\s\S]*?signingConfig signingConfigs\.debug/,
        (match) =>
          match.replace(
            'signingConfig signingConfigs.debug',
            'signingConfig System.getenv("NAVA_UPLOAD_STORE_FILE") ? signingConfigs.release : signingConfigs.debug',
          ),
      );
    }
    modConfig.modResults.contents = contents;
    return modConfig;
  });

  return config;
};
