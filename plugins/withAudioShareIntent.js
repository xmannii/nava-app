const fs = require('fs');
const path = require('path');
const {
  withAndroidManifest,
  withDangerousMod,
  withMainApplication,
} = require('expo/config-plugins');

const PACKAGE_NAME = 'ir.nimruz.nava';

const NAVA_SHARE_MODULE_KT = `package ${PACKAGE_NAME}

import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.OpenableColumns
import com.facebook.react.bridge.ActivityEventListener
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.WritableMap
import com.facebook.react.modules.core.DeviceEventManagerModule
import java.io.File

class NavaShareModule(
  private val reactContext: ReactApplicationContext
) : ReactContextBaseJavaModule(reactContext), ActivityEventListener {

  private var pendingAudio: WritableMap? = null

  init {
    reactContext.addActivityEventListener(this)
  }

  override fun getName(): String = "NavaShareModule"

  @ReactMethod
  fun addListener(eventName: String) {
    // Required for NativeEventEmitter
  }

  @ReactMethod
  fun removeListeners(count: Int) {
    // Required for NativeEventEmitter
  }

  @ReactMethod
  fun getInitialSharedAudio(promise: Promise) {
    try {
      if (pendingAudio == null) {
        val currentIntent = reactContext.currentActivity?.intent
        if (currentIntent != null) {
          pendingAudio = extractAudioFromIntent(currentIntent)
          if (pendingAudio != null) {
            currentIntent.action = Intent.ACTION_MAIN
          }
        }
      }
      promise.resolve(pendingAudio)
    } catch (e: Exception) {
      promise.resolve(null)
    }
  }

  @ReactMethod
  fun clearSharedAudio() {
    pendingAudio = null
  }

  override fun onActivityResult(
    activity: Activity,
    requestCode: Int,
    resultCode: Int,
    data: Intent?
  ) {
    // Not used
  }

  override fun onNewIntent(intent: Intent) {
    val payload = extractAudioFromIntent(intent) ?: return
    pendingAudio = payload
    if (reactContext.hasActiveReactInstance()) {
      reactContext
        .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
        .emit("NavaSharedAudio", payload)
    }
  }

  private fun extractAudioFromIntent(intent: Intent): WritableMap? {
    if (intent.action != Intent.ACTION_SEND) return null
    val mimeType = intent.type ?: ""
    if (!mimeType.startsWith("audio/") && mimeType != "application/ogg") {
      return null
    }

    val uri: Uri? = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      intent.getParcelableExtra(Intent.EXTRA_STREAM, Uri::class.java)
    } else {
      @Suppress("DEPRECATION")
      intent.getParcelableExtra(Intent.EXTRA_STREAM)
    }
    if (uri == null) return null

    val displayName = resolveDisplayName(uri) ?: "voice_note.ogg"
    val safeExt = displayName.substringAfterLast('.', "ogg")
      .replace(Regex("[^a-zA-Z0-9]"), "")
      .ifEmpty { "ogg" }
    val destFile = File(
      reactContext.cacheDir,
      "nava_shared_\${System.currentTimeMillis()}.\$safeExt"
    )

    reactContext.contentResolver.openInputStream(uri)?.use { input ->
      destFile.outputStream().use { output ->
        input.copyTo(output)
      }
    } ?: return null

    return Arguments.createMap().apply {
      putString("uri", "file://" + destFile.absolutePath)
      putString("fileName", displayName)
      putString("mimeType", mimeType)
    }
  }

  private fun resolveDisplayName(uri: Uri): String? {
    return try {
      reactContext.contentResolver.query(uri, null, null, null, null)?.use { cursor ->
        val idx = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME)
        if (idx >= 0 && cursor.moveToFirst()) cursor.getString(idx) else null
      }
    } catch (_: Exception) {
      null
    }
  }
}
`;

const NAVA_SHARE_PACKAGE_KT = `package ${PACKAGE_NAME}

import com.facebook.react.ReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.uimanager.ViewManager

class NavaSharePackage : ReactPackage {
  override fun createNativeModules(
    reactContext: ReactApplicationContext
  ): List<NativeModule> = listOf(NavaShareModule(reactContext))

  override fun createViewManagers(
    reactContext: ReactApplicationContext
  ): List<ViewManager<*, *>> = emptyList()
}
`;

/**
 * Registers Nava as an Android Share Sheet target for audio files & voice notes
 * (Telegram, WhatsApp, voice recorders) and copies incoming content:// URIs
 * into a local readable cache file for offline transcription.
 */
module.exports = function withAudioShareIntent(config) {
  // 1. Add ACTION_SEND intent-filter for audio/* and application/ogg to MainActivity
  config = withAndroidManifest(config, (modConfig) => {
    const app = modConfig.modResults.manifest.application?.[0];
    if (!app || !Array.isArray(app.activity)) return modConfig;

    const mainActivity =
      app.activity.find((a) => a.$?.['android:name'] === '.MainActivity') ||
      app.activity[0];
    if (!mainActivity) return modConfig;

    mainActivity['intent-filter'] = mainActivity['intent-filter'] || [];
    const alreadyExists = mainActivity['intent-filter'].some((filter) =>
      (filter.action || []).some(
        (act) => act.$?.['android:name'] === 'android.intent.action.SEND'
      )
    );

    if (!alreadyExists) {
      mainActivity['intent-filter'].push({
        action: [{ $: { 'android:name': 'android.intent.action.SEND' } }],
        category: [
          { $: { 'android:name': 'android.intent.category.DEFAULT' } },
        ],
        data: [
          { $: { 'android:mimeType': 'audio/*' } },
          { $: { 'android:mimeType': 'application/ogg' } },
        ],
      });
    }

    return modConfig;
  });

  // 2. Write NavaShareModule.kt and NavaSharePackage.kt
  config = withDangerousMod(config, [
    'android',
    async (modConfig) => {
      const packagePath = PACKAGE_NAME.split('.').join(path.sep);
      const kotlinDir = path.join(
        modConfig.modRequest.platformProjectRoot,
        'app',
        'src',
        'main',
        'java',
        packagePath
      );
      fs.mkdirSync(kotlinDir, { recursive: true });
      fs.writeFileSync(
        path.join(kotlinDir, 'NavaShareModule.kt'),
        NAVA_SHARE_MODULE_KT,
        'utf8'
      );
      fs.writeFileSync(
        path.join(kotlinDir, 'NavaSharePackage.kt'),
        NAVA_SHARE_PACKAGE_KT,
        'utf8'
      );
      return modConfig;
    },
  ]);

  // 3. Register NavaSharePackage in MainApplication.kt
  config = withMainApplication(config, (modConfig) => {
    let contents = modConfig.modResults.contents;
    if (!contents.includes('NavaSharePackage()')) {
      const anchor = 'PackageList(this).packages.apply {';
      if (contents.includes(anchor)) {
        contents = contents.replace(
          anchor,
          `${anchor}\n              add(NavaSharePackage())`
        );
      }
    }
    modConfig.modResults.contents = contents;
    return modConfig;
  });

  return config;
};
