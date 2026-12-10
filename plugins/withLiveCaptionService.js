const fs = require('fs');
const path = require('path');
const {
  withAndroidManifest,
  withDangerousMod,
  withMainApplication,
} = require('expo/config-plugins');

const PACKAGE_NAME = 'ir.nimruz.nava';

const REQUIRED_PERMISSIONS = [
  'android.permission.SYSTEM_ALERT_WINDOW',
  'android.permission.FOREGROUND_SERVICE',
  'android.permission.FOREGROUND_SERVICE_MICROPHONE',
  'android.permission.FOREGROUND_SERVICE_MEDIA_PROJECTION',
  'android.permission.POST_NOTIFICATIONS',
];

const KOTLIN_FILES = [
  'NavaLiveCaptionState.kt',
  'NavaLiveCaptionService.kt',
  'NavaQuickTileService.kt',
  'NavaLiveCaptionModule.kt',
  'NavaLiveCaptionPackage.kt',
];

/**
 * Adds Nava v1.5 native Android capabilities:
 * - Floating Live-Caption overlay (SYSTEM_ALERT_WINDOW)
 * - Background listening Foreground Service (microphone + internal audio MediaProjection)
 * - Background Name/Keyword alerts (vibration + heads-up notification)
 * - Android Quick Settings Tile ("زیرنویس نوا")
 */
module.exports = function withLiveCaptionService(config) {
  // 1. Add permissions and <service> declarations to AndroidManifest.xml
  config = withAndroidManifest(config, (modConfig) => {
    const manifest = modConfig.modResults.manifest;

    manifest['uses-permission'] = manifest['uses-permission'] || [];
    for (const perm of REQUIRED_PERMISSIONS) {
      const exists = manifest['uses-permission'].some(
        (p) => p.$?.['android:name'] === perm,
      );
      if (!exists) {
        manifest['uses-permission'].push({ $: { 'android:name': perm } });
      }
    }

    const app = manifest.application?.[0];
    if (!app) return modConfig;

    app.service = app.service || [];

    const hasLiveService = app.service.some(
      (s) => s.$?.['android:name'] === '.NavaLiveCaptionService',
    );
    if (!hasLiveService) {
      app.service.push({
        $: {
          'android:name': '.NavaLiveCaptionService',
          'android:exported': 'false',
          'android:foregroundServiceType': 'microphone|mediaProjection',
        },
      });
    }

    const hasTileService = app.service.some(
      (s) => s.$?.['android:name'] === '.NavaQuickTileService',
    );
    if (!hasTileService) {
      app.service.push({
        $: {
          'android:name': '.NavaQuickTileService',
          'android:exported': 'true',
          'android:label': 'زیرنویس نوا',
          'android:icon': '@drawable/ic_nava_tile',
          'android:permission': 'android.permission.BIND_QUICK_SETTINGS_TILE',
        },
        'intent-filter': [
          {
            action: [
              {
                $: {
                  'android:name':
                    'android.service.quicksettings.action.QS_TILE',
                },
              },
            ],
          },
        ],
      });
    }

    return modConfig;
  });

  // 2. Copy Kotlin files & tile vector drawable into android/app/src/main/
  config = withDangerousMod(config, [
    'android',
    async (modConfig) => {
      const nativeSrcDir = path.join(__dirname, 'native');
      const androidMain = path.join(
        modConfig.modRequest.platformProjectRoot,
        'app',
        'src',
        'main',
      );
      const kotlinDir = path.join(
        androidMain,
        'java',
        ...PACKAGE_NAME.split('.'),
      );
      const drawableDir = path.join(androidMain, 'res', 'drawable');

      fs.mkdirSync(kotlinDir, { recursive: true });
      fs.mkdirSync(drawableDir, { recursive: true });

      for (const file of KOTLIN_FILES) {
        fs.copyFileSync(
          path.join(nativeSrcDir, file),
          path.join(kotlinDir, file),
        );
      }

      fs.copyFileSync(
        path.join(nativeSrcDir, 'ic_nava_tile.xml'),
        path.join(drawableDir, 'ic_nava_tile.xml'),
      );

      return modConfig;
    },
  ]);

  // 3. Register NavaLiveCaptionPackage in MainApplication.kt
  config = withMainApplication(config, (modConfig) => {
    let contents = modConfig.modResults.contents;
    if (!contents.includes('NavaLiveCaptionPackage()')) {
      const anchor = 'PackageList(this).packages.apply {';
      if (contents.includes(anchor)) {
        contents = contents.replace(
          anchor,
          `${anchor}\n              add(NavaLiveCaptionPackage())`,
        );
      }
    }
    modConfig.modResults.contents = contents;
    return modConfig;
  });

  return config;
};
