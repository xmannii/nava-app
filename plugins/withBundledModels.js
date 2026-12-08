const fs = require('fs');
const path = require('path');
const { withDangerousMod } = require('expo/config-plugins');

/**
 * Copies any locally pre-downloaded offline ASR models from `app/bundled-models/`
 * into `android/app/src/main/assets/models/` during `expo prebuild`.
 *
 * This lets you ship an APK that works 100% offline on first launch with zero
 * internet download. If `bundled-models/` is empty, the app gracefully offers
 * a one-time in-app download instead.
 */
function copyDirRecursive(src, dest) {
  if (!fs.existsSync(src)) return;
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDirRecursive(srcPath, destPath);
    } else if (entry.isFile() && !entry.name.startsWith('.')) {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

module.exports = function withBundledModels(config) {
  return withDangerousMod(config, [
    'android',
    async (modConfig) => {
      const projectRoot = modConfig.modRequest.projectRoot;
      const srcDir = path.join(projectRoot, 'bundled-models');
      const destDir = path.join(
        modConfig.modRequest.platformProjectRoot,
        'app',
        'src',
        'main',
        'assets',
        'models'
      );

      if (fs.existsSync(srcDir)) {
        copyDirRecursive(srcDir, destDir);
      }

      return modConfig;
    },
  ]);
};
