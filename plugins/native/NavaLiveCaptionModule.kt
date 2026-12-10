package ir.nimruz.nava

import android.Manifest
import android.app.Activity
import android.app.StatusBarManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.drawable.Icon
import android.media.projection.MediaProjectionManager
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.core.content.ContextCompat
import com.facebook.react.bridge.ActivityEventListener
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.ReadableMap
import com.facebook.react.bridge.WritableMap
import com.facebook.react.modules.core.DeviceEventManagerModule

class NavaLiveCaptionModule(
  private val reactContext: ReactApplicationContext,
) : ReactContextBaseJavaModule(reactContext), ActivityEventListener, NavaBgEventListener {

  companion object {
    private const val REQ_MEDIA_PROJECTION = 4812
    private const val EVENT_NAME = "NavaBgCaptionEvent"
  }

  private var pendingProjectionPromise: Promise? = null
  private var pendingProjectionShowOverlay: Boolean = true

  init {
    reactContext.addActivityEventListener(this)
    NavaLiveCaptionState.listener = this
  }

  override fun getName(): String = "NavaLiveCaptionModule"

  @ReactMethod
  fun addListener(eventName: String) {
    // Required for NativeEventEmitter
  }

  @ReactMethod
  fun removeListeners(count: Int) {
    // Required for NativeEventEmitter
  }

  @ReactMethod
  fun getCapabilities(promise: Promise) {
    val overlayGranted = Build.VERSION.SDK_INT < Build.VERSION_CODES.M ||
      Settings.canDrawOverlays(reactContext)
    val notifGranted = Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU ||
      ContextCompat.checkSelfPermission(
        reactContext,
        Manifest.permission.POST_NOTIFICATIONS,
      ) == PackageManager.PERMISSION_GRANTED
    val micGranted = ContextCompat.checkSelfPermission(
      reactContext,
      Manifest.permission.RECORD_AUDIO,
    ) == PackageManager.PERMISSION_GRANTED

    val map = Arguments.createMap().apply {
      putBoolean("overlayGranted", overlayGranted)
      putBoolean("notificationGranted", notifGranted)
      putBoolean("micGranted", micGranted)
      putBoolean("internalAudioSupported", Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q)
      putBoolean("quickTilePromptSupported", Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU)
      putBoolean("running", NavaLiveCaptionState.isRunning)
      putString("mode", NavaLiveCaptionState.currentMode)
      putBoolean("overlayVisible", NavaLiveCaptionState.overlayVisible)
    }
    promise.resolve(map)
  }

  @ReactMethod
  fun requestOverlayPermission(promise: Promise) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M || Settings.canDrawOverlays(reactContext)) {
      promise.resolve(true)
      return
    }
    try {
      val intent = Intent(
        Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
        Uri.parse("package:${reactContext.packageName}"),
      ).apply {
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      }
      reactContext.startActivity(intent)
      promise.resolve(false)
    } catch (e: Exception) {
      promise.reject("OVERLAY_PERM_ERROR", e.message, e)
    }
  }

  @ReactMethod
  fun syncConfig(configMap: ReadableMap, promise: Promise) {
    try {
      val current = NavaLiveCaptionState.loadConfig(reactContext)
      val keywords = if (configMap.hasKey("keywords") && !configMap.isNull("keywords")) {
        val arr = configMap.getArray("keywords")
        if (arr != null) {
          (0 until arr.size()).mapNotNull { arr.getString(it)?.trim()?.takeIf { s -> s.isNotEmpty() } }
        } else {
          current.keywords
        }
      } else {
        current.keywords
      }
      val fontSize = if (configMap.hasKey("fontSize")) {
        configMap.getInt("fontSize").coerceIn(14, 34)
      } else {
        current.fontSize
      }
      val decoding = if (configMap.hasKey("decodingMethod")) {
        configMap.getString("decodingMethod") ?: current.decodingMethod
      } else {
        current.decodingMethod
      }
      val vibration = if (configMap.hasKey("keywordVibration")) {
        configMap.getBoolean("keywordVibration")
      } else {
        current.keywordVibration
      }

      NavaLiveCaptionState.saveConfig(
        reactContext,
        current.copy(
          keywords = keywords,
          fontSize = fontSize,
          decodingMethod = decoding,
          keywordVibration = vibration,
        ),
      )

      if (NavaLiveCaptionState.isRunning) {
        val reload = Intent(reactContext, NavaLiveCaptionService::class.java).apply {
          action = NavaLiveCaptionService.ACTION_RELOAD_CONFIG
        }
        reactContext.startService(reload)
      }
      promise.resolve(true)
    } catch (e: Exception) {
      promise.reject("SYNC_CONFIG_ERROR", e.message, e)
    }
  }

  @ReactMethod
  fun startBackgroundMic(showOverlay: Boolean, promise: Promise) {
    try {
      val intent = Intent(reactContext, NavaLiveCaptionService::class.java).apply {
        action = NavaLiveCaptionService.ACTION_START_MIC
        putExtra(NavaLiveCaptionService.EXTRA_SHOW_OVERLAY, showOverlay)
      }
      ContextCompat.startForegroundService(reactContext, intent)
      promise.resolve(true)
    } catch (e: Exception) {
      promise.reject("START_MIC_ERROR", e.message, e)
    }
  }

  @ReactMethod
  fun startInternalAudio(showOverlay: Boolean, promise: Promise) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
      promise.reject("UNSUPPORTED", "ضبط صدای داخلی نیاز به اندروید ۱۰ یا بالاتر دارد.")
      return
    }
    val activity = reactContext.currentActivity
    if (activity == null) {
      promise.reject("NO_ACTIVITY", "صفحه برنامه فعال نیست.")
      return
    }
    try {
      pendingProjectionPromise?.reject("CANCELLED", "درخواست قبلی لغو شد.")
      pendingProjectionPromise = promise
      pendingProjectionShowOverlay = showOverlay
      val mpm = reactContext.getSystemService(Context.MEDIA_PROJECTION_SERVICE) as MediaProjectionManager
      val captureIntent = mpm.createScreenCaptureIntent()
      activity.startActivityForResult(captureIntent, REQ_MEDIA_PROJECTION)
    } catch (e: Exception) {
      pendingProjectionPromise = null
      promise.reject("PROJECTION_ERROR", e.message, e)
    }
  }

  @ReactMethod
  fun stopService(promise: Promise) {
    try {
      val intent = Intent(reactContext, NavaLiveCaptionService::class.java).apply {
        action = NavaLiveCaptionService.ACTION_STOP
      }
      reactContext.startService(intent)
      promise.resolve(true)
    } catch (e: Exception) {
      promise.resolve(false)
    }
  }

  @ReactMethod
  fun setOverlayVisible(visible: Boolean, promise: Promise) {
    try {
      if (!NavaLiveCaptionState.isRunning) {
        promise.resolve(false)
        return
      }
      val intent = Intent(reactContext, NavaLiveCaptionService::class.java).apply {
        action = NavaLiveCaptionService.ACTION_SET_OVERLAY
        putExtra(NavaLiveCaptionService.EXTRA_SHOW_OVERLAY, visible)
      }
      reactContext.startService(intent)
      promise.resolve(true)
    } catch (e: Exception) {
      promise.reject("OVERLAY_TOGGLE_ERROR", e.message, e)
    }
  }

  @ReactMethod
  fun requestAddQuickTile(promise: Promise) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
      promise.resolve("manual")
      return
    }
    try {
      val sbm = reactContext.getSystemService(StatusBarManager::class.java)
      if (sbm == null) {
        promise.resolve("manual")
        return
      }
      val iconRes = reactContext.resources.getIdentifier("ic_nava_tile", "drawable", reactContext.packageName)
      val icon = Icon.createWithResource(
        reactContext,
        if (iconRes != 0) iconRes else reactContext.applicationInfo.icon,
      )
      sbm.requestAddTileService(
        ComponentName(reactContext, NavaQuickTileService::class.java),
        "زیرنویس نوا",
        icon,
        reactContext.mainExecutor,
      ) { resultCode ->
        val status = when (resultCode) {
          StatusBarManager.TILE_ADD_REQUEST_RESULT_TILE_ADDED -> "added"
          StatusBarManager.TILE_ADD_REQUEST_RESULT_TILE_ALREADY_ADDED -> "already_added"
          else -> "declined"
        }
        promise.resolve(status)
      }
    } catch (e: Exception) {
      promise.resolve("manual")
    }
  }

  override fun onActivityResult(
    activity: Activity,
    requestCode: Int,
    resultCode: Int,
    data: Intent?,
  ) {
    if (requestCode != REQ_MEDIA_PROJECTION) return
    val promise = pendingProjectionPromise ?: return
    pendingProjectionPromise = null

    if (resultCode != Activity.RESULT_OK || data == null) {
      promise.resolve(false)
      return
    }

    try {
      val intent = Intent(reactContext, NavaLiveCaptionService::class.java).apply {
        action = NavaLiveCaptionService.ACTION_START_INTERNAL
        putExtra(NavaLiveCaptionService.EXTRA_SHOW_OVERLAY, pendingProjectionShowOverlay)
        putExtra(NavaLiveCaptionService.EXTRA_RESULT_CODE, resultCode)
        putExtra(NavaLiveCaptionService.EXTRA_RESULT_DATA, data)
      }
      ContextCompat.startForegroundService(reactContext, intent)
      promise.resolve(true)
    } catch (e: Exception) {
      promise.reject("START_INTERNAL_ERROR", e.message, e)
    }
  }

  override fun onNewIntent(intent: Intent) {
    // Unused
  }

  // ---- NavaBgEventListener callbacks -> JS ----

  private fun emit(payload: WritableMap) {
    if (!reactContext.hasActiveReactInstance()) return
    try {
      reactContext
        .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
        .emit(EVENT_NAME, payload)
    } catch (_: Exception) {
    }
  }

  override fun onPartial(text: String) {
    emit(Arguments.createMap().apply {
      putString("type", "partial")
      putString("text", text)
    })
  }

  override fun onFinal(text: String, isNewTurn: Boolean, matchedKeywords: List<String>) {
    emit(Arguments.createMap().apply {
      putString("type", "final")
      putString("text", text)
      putBoolean("isNewTurn", isNewTurn)
      putArray("matchedKeywords", Arguments.fromList(matchedKeywords))
    })
  }

  override fun onStateChanged(running: Boolean, mode: String, overlayVisible: Boolean) {
    emit(Arguments.createMap().apply {
      putString("type", "state")
      putBoolean("running", running)
      putString("mode", mode)
      putBoolean("overlayVisible", overlayVisible)
    })
  }

  override fun onKeywordAlert(keyword: String) {
    emit(Arguments.createMap().apply {
      putString("type", "keyword")
      putString("keyword", keyword)
    })
  }

  override fun onError(message: String) {
    emit(Arguments.createMap().apply {
      putString("type", "error")
      putString("message", message)
    })
  }

  override fun invalidate() {
    if (NavaLiveCaptionState.listener === this) {
      NavaLiveCaptionState.listener = null
    }
    super.invalidate()
  }
}
