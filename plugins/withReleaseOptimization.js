const { withDangerousMod } = require('expo/config-plugins');
const fs = require('fs');
const path = require('path');

const PROGUARD_MARKER = '# Nava sherpa-onnx & JNI keep rules';
const PROGUARD_RULES = `
${PROGUARD_MARKER}
-keep class com.k2fsa.sherpa.onnx.** { *; }
-keep class com.sherpaonnx.** { *; }
-keep class ir.nimruz.nava.** { *; }
-dontwarn com.k2fsa.sherpa.onnx.**
`;

module.exports = function withReleaseOptimization(config) {
  return withDangerousMod(config, [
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
          fs.writeFileSync(proguardPath, `${content.trimEnd()}\n${PROGUARD_RULES}`, 'utf8');
        }
      }
      return modConfig;
    },
  ]);
};
