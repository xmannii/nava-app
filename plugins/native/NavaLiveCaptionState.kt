package ir.nimruz.nava

import android.content.ComponentName
import android.content.Context
import android.os.Build
import android.service.quicksettings.TileService
import org.json.JSONArray

data class NavaCaptionConfig(
  val keywords: List<String> = listOf("نوبت", "شماره", "اورژانس"),
  val fontSize: Int = 20,
  val decodingMethod: String = "greedy_search",
  val keywordVibration: Boolean = true,
  val overlayY: Int = 180,
)

interface NavaBgEventListener {
  fun onPartial(text: String)
  fun onFinal(text: String, isNewTurn: Boolean, matchedKeywords: List<String>)
  fun onStateChanged(running: Boolean, mode: String, overlayVisible: Boolean)
  fun onKeywordAlert(keyword: String)
  fun onError(message: String)
}

object NavaLiveCaptionState {
  private const val PREFS_NAME = "nava_live_caption_prefs"
  private const val KEY_KEYWORDS = "keywords_json"
  private const val KEY_FONT_SIZE = "font_size"
  private const val KEY_DECODING = "decoding_method"
  private const val KEY_VIBRATION = "keyword_vibration"
  private const val KEY_OVERLAY_Y = "overlay_y"

  @Volatile var isRunning: Boolean = false
  @Volatile var currentMode: String = "idle" // "idle" | "mic" | "internal"
  @Volatile var overlayVisible: Boolean = false
  @Volatile var listener: NavaBgEventListener? = null

  fun saveConfig(context: Context, config: NavaCaptionConfig) {
    val arr = JSONArray()
    config.keywords.forEach { arr.put(it) }
    context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
      .edit()
      .putString(KEY_KEYWORDS, arr.toString())
      .putInt(KEY_FONT_SIZE, config.fontSize.coerceIn(14, 34))
      .putString(KEY_DECODING, config.decodingMethod)
      .putBoolean(KEY_VIBRATION, config.keywordVibration)
      .apply()
  }

  fun saveOverlayY(context: Context, y: Int) {
    context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
      .edit()
      .putInt(KEY_OVERLAY_Y, y)
      .apply()
  }

  fun saveOverlayFontSize(context: Context, fontSize: Int) {
    context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
      .edit()
      .putInt(KEY_FONT_SIZE, fontSize.coerceIn(14, 34))
      .apply()
  }

  fun loadConfig(context: Context): NavaCaptionConfig {
    val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
    val kwJson = prefs.getString(KEY_KEYWORDS, null)
    val keywords = if (kwJson != null) {
      try {
        val arr = JSONArray(kwJson)
        (0 until arr.length()).mapNotNull { arr.optString(it)?.trim()?.takeIf { s -> s.isNotEmpty() } }
      } catch (_: Exception) {
        listOf("نوبت", "شماره", "اورژانس")
      }
    } else {
      listOf("نوبت", "شماره", "اورژانس")
    }
    val fontSize = prefs.getInt(KEY_FONT_SIZE, 20).coerceIn(14, 34)
    val decoding = prefs.getString(KEY_DECODING, "greedy_search") ?: "greedy_search"
    val vibration = prefs.getBoolean(KEY_VIBRATION, true)
    val overlayY = prefs.getInt(KEY_OVERLAY_Y, 180)
    return NavaCaptionConfig(
      keywords = keywords,
      fontSize = fontSize,
      decodingMethod = decoding,
      keywordVibration = vibration,
      overlayY = overlayY,
    )
  }

  fun notifyState(context: Context, running: Boolean, mode: String, overlay: Boolean) {
    isRunning = running
    currentMode = mode
    overlayVisible = overlay
    listener?.onStateChanged(running, mode, overlay)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
      try {
        TileService.requestListeningState(
          context,
          ComponentName(context, NavaQuickTileService::class.java),
        )
      } catch (_: Exception) {
        // Non-fatal if tile hasn't been added yet
      }
    }
  }

  fun normalizePersian(text: String): String {
    return text
      .replace('ي', 'ی')
      .replace('ك', 'ک')
      .replace('ة', 'ه')
      .replace("\u200C", " ")
      .replace(Regex("[\\u064B-\\u065F\\u0670]"), "")
      .replace(Regex("\\s+"), " ")
      .trim()
      .lowercase()
  }

  fun findMatchedKeywords(text: String, keywords: List<String>): List<String> {
    if (text.isBlank() || keywords.isEmpty()) return emptyList()
    val normText = normalizePersian(text)
    if (normText.isEmpty()) return emptyList()
    val matched = mutableListOf<String>()
    for (kw in keywords) {
      val normKw = normalizePersian(kw)
      if (normKw.isNotEmpty() && normText.contains(normKw)) {
        matched.add(kw)
      }
    }
    return matched
  }
}
