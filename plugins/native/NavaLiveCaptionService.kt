package ir.nimruz.nava

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioPlaybackCaptureConfiguration
import android.media.AudioRecord
import android.media.MediaRecorder
import android.media.projection.MediaProjection
import android.media.projection.MediaProjectionManager
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import android.provider.Settings
import android.text.SpannableStringBuilder
import android.text.Spanned
import android.text.style.ForegroundColorSpan
import android.util.Log
import android.util.TypedValue
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.WindowManager
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat
import androidx.core.content.res.ResourcesCompat
import com.k2fsa.sherpa.onnx.EndpointConfig
import com.k2fsa.sherpa.onnx.EndpointRule
import com.k2fsa.sherpa.onnx.FeatureConfig
import com.k2fsa.sherpa.onnx.OnlineModelConfig
import com.k2fsa.sherpa.onnx.OnlineRecognizer
import com.k2fsa.sherpa.onnx.OnlineRecognizerConfig
import com.k2fsa.sherpa.onnx.OnlineStream
import com.k2fsa.sherpa.onnx.OnlineTransducerModelConfig
import java.util.concurrent.atomic.AtomicBoolean
import kotlin.math.abs
import kotlin.math.min
import kotlin.math.sqrt

class NavaLiveCaptionService : Service() {

  companion object {
    private const val TAG = "NavaLiveCaptionService"
    private const val CHANNEL_LIVE = "nava_live_caption_channel"
    private const val CHANNEL_ALERT = "nava_keyword_alert_channel"
    private const val NOTIF_LIVE_ID = 4101
    private const val NOTIF_ALERT_BASE_ID = 4200

    const val ACTION_START_MIC = "ir.nimruz.nava.action.START_MIC"
    const val ACTION_START_INTERNAL = "ir.nimruz.nava.action.START_INTERNAL"
    const val ACTION_STOP = "ir.nimruz.nava.action.STOP"
    const val ACTION_SET_OVERLAY = "ir.nimruz.nava.action.SET_OVERLAY"
    const val ACTION_RELOAD_CONFIG = "ir.nimruz.nava.action.RELOAD_CONFIG"

    const val EXTRA_SHOW_OVERLAY = "extra_show_overlay"
    const val EXTRA_RESULT_CODE = "extra_result_code"
    const val EXTRA_RESULT_DATA = "extra_result_data"

    private const val SAMPLE_RATE = 16000
    private const val MODEL_ASSET_DIR = "models/shenava-rizeh-v16-streaming"
    private const val KEYWORD_COOLDOWN_MS = 6000L
    private const val NEW_TURN_SILENCE_MS = 4500L
  }

  private val mainHandler = Handler(Looper.getMainLooper())
  private val running = AtomicBoolean(false)

  private var workerThread: Thread? = null
  private var recognizer: OnlineRecognizer? = null
  private var stream: OnlineStream? = null
  private var audioRecord: AudioRecord? = null
  private var mediaProjection: MediaProjection? = null
  private var mediaProjectionCallback: MediaProjection.Callback? = null

  private var windowManager: WindowManager? = null
  private var overlayRoot: LinearLayout? = null
  private var overlayBackground: GradientDrawable? = null
  private var overlayModeLabel: TextView? = null
  private var overlayTextView: TextView? = null
  private var overlayScrollView: ScrollView? = null
  private var overlayParams: WindowManager.LayoutParams? = null

  private var config: NavaCaptionConfig = NavaCaptionConfig()
  private var currentMode: String = "mic"
  private var overlayRequested: Boolean = true

  private val recentSettledLines = ArrayDeque<String>(6)
  private var latestPartial: String = ""
  private var lastFinalTimeMs: Long = 0L
  private val lastKeywordFireMs = HashMap<String, Long>()
  private var lastNotifUpdateMs: Long = 0L

  private var dastkhatMedium: Typeface? = null
  private var dastkhatBold: Typeface? = null

  override fun onCreate() {
    super.onCreate()
    createNotificationChannels()
    loadFonts()
    config = NavaLiveCaptionState.loadConfig(this)
  }

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    val action = intent?.action ?: ACTION_START_MIC
    config = NavaLiveCaptionState.loadConfig(this)

    when (action) {
      ACTION_STOP -> {
        stopEverything()
        stopSelf()
        return START_NOT_STICKY
      }

      ACTION_SET_OVERLAY -> {
        val visible = intent?.getBooleanExtra(EXTRA_SHOW_OVERLAY, true) ?: true
        overlayRequested = visible
        mainHandler.post {
          if (visible) {
            ensureOverlayShown()
          } else {
            removeOverlay()
          }
          NavaLiveCaptionState.notifyState(
            this,
            running.get(),
            currentMode,
            overlayRoot != null,
          )
        }
        return START_STICKY
      }

      ACTION_RELOAD_CONFIG -> {
        mainHandler.post {
          overlayTextView?.setTextSize(TypedValue.COMPLEX_UNIT_SP, config.fontSize.toFloat())
        }
        return START_STICKY
      }

      ACTION_START_MIC -> {
        val showOverlay = intent?.getBooleanExtra(EXTRA_SHOW_OVERLAY, true) ?: true
        startCaptureSession(
          mode = "mic",
          showOverlay = showOverlay,
          resultCode = Activity.RESULT_CANCELED,
          resultData = null,
        )
        return START_STICKY
      }

      ACTION_START_INTERNAL -> {
        val showOverlay = intent?.getBooleanExtra(EXTRA_SHOW_OVERLAY, true) ?: true
        val resultCode = intent?.getIntExtra(EXTRA_RESULT_CODE, Activity.RESULT_CANCELED)
          ?: Activity.RESULT_CANCELED
        val resultData: Intent? = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
          intent?.getParcelableExtra(EXTRA_RESULT_DATA, Intent::class.java)
        } else {
          @Suppress("DEPRECATION")
          intent?.getParcelableExtra(EXTRA_RESULT_DATA)
        }
        startCaptureSession(
          mode = "internal",
          showOverlay = showOverlay,
          resultCode = resultCode,
          resultData = resultData,
        )
        return START_STICKY
      }
    }

    return START_NOT_STICKY
  }

  private fun startCaptureSession(
    mode: String,
    showOverlay: Boolean,
    resultCode: Int,
    resultData: Intent?,
  ) {
    // Stop any previous capture thread cleanly before starting a new mode
    stopCaptureOnly()

    currentMode = mode
    overlayRequested = showOverlay
    recentSettledLines.clear()
    latestPartial = ""

    // Android 14+ requires startForeground() with the exact foregroundServiceType
    // BEFORE calling MediaProjectionManager.getMediaProjection() or AudioRecord.
    val fgType = if (mode == "internal") {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
        ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION
      } else {
        0
      }
    } else {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
        ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE
      } else {
        0
      }
    }

    val notification = buildLiveNotification(
      mode = mode,
      bodyText = if (mode == "internal") {
        "در حال شنیدن صدای داخلی گوشی..."
      } else {
        "در حال شنیدن صدای اطراف..."
      },
    )

    try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q && fgType != 0) {
        startForeground(NOTIF_LIVE_ID, notification, fgType)
      } else {
        startForeground(NOTIF_LIVE_ID, notification)
      }
    } catch (e: Exception) {
      Log.e(TAG, "startForeground failed: ${e.message}", e)
      NavaLiveCaptionState.listener?.onError("خطا در شروع سرویس پس‌زمینه: ${e.message}")
      stopSelf()
      return
    }

    // Prepare MediaProjection if internal audio capture was requested
    if (mode == "internal") {
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
        NavaLiveCaptionState.listener?.onError("ضبط صدای داخلی نیاز به اندروید ۱۰ یا بالاتر دارد.")
        stopEverything()
        stopSelf()
        return
      }
      if (resultCode != Activity.RESULT_OK || resultData == null) {
        NavaLiveCaptionState.listener?.onError("اجازه ضبط صدای داخلی داده نشد.")
        stopEverything()
        stopSelf()
        return
      }
      try {
        val mpm = getSystemService(Context.MEDIA_PROJECTION_SERVICE) as MediaProjectionManager
        val projection = mpm.getMediaProjection(resultCode, resultData)
        if (projection == null) {
          NavaLiveCaptionState.listener?.onError("سرویس ضبط صدای داخلی آماده نشد.")
          stopEverything()
          stopSelf()
          return
        }
        val callback = object : MediaProjection.Callback() {
          override fun onStop() {
            mainHandler.post {
              stopEverything()
              stopSelf()
            }
          }
        }
        projection.registerCallback(callback, mainHandler)
        mediaProjection = projection
        mediaProjectionCallback = callback
      } catch (e: Exception) {
        Log.e(TAG, "getMediaProjection failed: ${e.message}", e)
        NavaLiveCaptionState.listener?.onError("خطا در دریافت صدای داخلی گوشی.")
        stopEverything()
        stopSelf()
        return
      }
    } else {
      // Check RECORD_AUDIO permission for mic mode
      val micGranted = ContextCompat.checkSelfPermission(
        this,
        Manifest.permission.RECORD_AUDIO,
      ) == PackageManager.PERMISSION_GRANTED
      if (!micGranted) {
        NavaLiveCaptionState.listener?.onError("دسترسی میکروفون داده نشده است.")
        stopEverything()
        stopSelf()
        return
      }
    }

    mainHandler.post {
      if (overlayRequested) {
        ensureOverlayShown()
      } else {
        removeOverlay()
      }
      updateOverlayHeader()
      renderOverlayCaption("در حال آماده‌سازی موتور آفلاین...")
    }

    running.set(true)
    NavaLiveCaptionState.notifyState(
      this,
      running = true,
      mode = currentMode,
      overlay = overlayRequested && canDrawOverlays(),
    )

    val thread = Thread({ runRecognitionLoop(mode) }, "NavaLiveCaptionLoop")
    thread.priority = Thread.MAX_PRIORITY
    workerThread = thread
    thread.start()
  }

  @SuppressLint("MissingPermission")
  private fun runRecognitionLoop(mode: String) {
    try {
      val rec = createRecognizer()
      val st = rec.createStream("")
      recognizer = rec
      stream = st

      val minBufBytes = AudioRecord.getMinBufferSize(
        SAMPLE_RATE,
        AudioFormat.CHANNEL_IN_MONO,
        AudioFormat.ENCODING_PCM_16BIT,
      ).coerceAtLeast(SAMPLE_RATE / 5 * 2)
      val bufferBytes = minBufBytes * 2

      val record: AudioRecord = if (mode == "internal" && Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
        val projection = mediaProjection
          ?: throw IllegalStateException("MediaProjection is null")
        val captureConfig = AudioPlaybackCaptureConfiguration.Builder(projection)
          .addMatchingUsage(AudioAttributes.USAGE_MEDIA)
          .addMatchingUsage(AudioAttributes.USAGE_GAME)
          .addMatchingUsage(AudioAttributes.USAGE_UNKNOWN)
          .build()
        val format = AudioFormat.Builder()
          .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
          .setSampleRate(SAMPLE_RATE)
          .setChannelMask(AudioFormat.CHANNEL_IN_MONO)
          .build()
        AudioRecord.Builder()
          .setAudioFormat(format)
          .setBufferSizeInBytes(bufferBytes)
          .setAudioPlaybackCaptureConfig(captureConfig)
          .build()
      } else {
        AudioRecord(
          MediaRecorder.AudioSource.VOICE_RECOGNITION,
          SAMPLE_RATE,
          AudioFormat.CHANNEL_IN_MONO,
          AudioFormat.ENCODING_PCM_16BIT,
          bufferBytes,
        )
      }

      if (record.state != AudioRecord.STATE_INITIALIZED) {
        record.release()
        throw IllegalStateException("AudioRecord failed to initialize for mode=$mode")
      }

      audioRecord = record
      record.startRecording()

      mainHandler.post {
        renderOverlayCaption(
          if (mode == "internal") {
            "صدای فیلم، ویس یا برنامه را پخش کنید..."
          } else {
            "در حال شنیدن... صحبت کنید"
          },
        )
      }

      val chunkSamples = 1600 // 100ms at 16kHz
      val shortBuf = ShortArray(chunkSamples)
      val floatBuf = FloatArray(chunkSamples)
      var lastEmittedPartial = ""

      while (running.get()) {
        val read = record.read(shortBuf, 0, shortBuf.size)
        if (read <= 0) {
          if (read < 0) {
            Log.w(TAG, "AudioRecord.read returned $read")
          }
          continue
        }

        // Convert PCM16 to normalized float [-1, 1] with gentle quiet-speech gain
        var sumSq = 0.0
        var peak = 0f
        for (i in 0 until read) {
          val v = shortBuf[i] / 32768.0f
          floatBuf[i] = v
          val av = abs(v)
          if (av > peak) peak = av
          sumSq += v * v
        }
        val rms = sqrt(sumSq / read).toFloat()
        if (rms >= 0.01f && peak > 0.015f && peak < 0.25f) {
          val gain = min(3.5f, 0.45f / peak)
          for (i in 0 until read) {
            val scaled = floatBuf[i] * gain
            floatBuf[i] = scaled.coerceIn(-1f, 1f)
          }
        }

        val feedArray = if (read == floatBuf.size) floatBuf else floatBuf.copyOf(read)
        st.acceptWaveform(feedArray, SAMPLE_RATE)

        while (rec.isReady(st)) {
          rec.decode(st)
        }

        val text = rec.getResult(st).text.trim()
        val isEndpoint = rec.isEndpoint(st)

        if (isEndpoint) {
          if (text.isNotEmpty()) {
            val now = System.currentTimeMillis()
            val isNewTurn = lastFinalTimeMs > 0L && (now - lastFinalTimeMs) > NEW_TURN_SILENCE_MS
            lastFinalTimeMs = now
            handleFinalUtterance(text, isNewTurn)
          }
          rec.reset(st)
          lastEmittedPartial = ""
          latestPartial = ""
          mainHandler.post { renderOverlayCaption() }
        } else if (text != lastEmittedPartial) {
          lastEmittedPartial = text
          latestPartial = text
          checkKeywords(text)
          NavaLiveCaptionState.listener?.onPartial(text)
          mainHandler.post { renderOverlayCaption() }
          maybeUpdateNotification(text)
        }
      }
    } catch (e: Exception) {
      Log.e(TAG, "Recognition loop error: ${e.message}", e)
      if (running.get()) {
        NavaLiveCaptionState.listener?.onError(
          if (mode == "internal") {
            "خطا در شنیدن صدای داخلی: ${e.message ?: "نامشخص"}"
          } else {
            "خطا در شنیدن پس‌زمینه: ${e.message ?: "نامشخص"}"
          },
        )
        mainHandler.post {
          stopEverything()
          stopSelf()
        }
      }
    } finally {
      cleanupAudioAndRecognizer()
    }
  }

  private fun createRecognizer(): OnlineRecognizer {
    val decoding = config.decodingMethod.ifBlank { "greedy_search" }
    val modelConfig = OnlineModelConfig(
      transducer = OnlineTransducerModelConfig(
        encoder = "$MODEL_ASSET_DIR/encoder.int8.onnx",
        decoder = "$MODEL_ASSET_DIR/decoder.int8.onnx",
        joiner = "$MODEL_ASSET_DIR/joiner.int8.onnx",
      ),
      tokens = "$MODEL_ASSET_DIR/tokens.txt",
      numThreads = 4,
      debug = false,
      provider = "cpu",
      modelType = "",
    )
    val recognizerConfig = OnlineRecognizerConfig(
      featConfig = FeatureConfig(sampleRate = SAMPLE_RATE, featureDim = 80, dither = 0f),
      modelConfig = modelConfig,
      endpointConfig = EndpointConfig(
        rule1 = EndpointRule(false, 2.4f, 0f),
        rule2 = EndpointRule(true, 1.0f, 0f),
        rule3 = EndpointRule(false, 0f, 20f),
      ),
      enableEndpoint = true,
      decodingMethod = decoding,
      maxActivePaths = 4,
    )
    return OnlineRecognizer(assetManager = assets, config = recognizerConfig)
  }

  private fun handleFinalUtterance(text: String, isNewTurn: Boolean) {
    val matched = checkKeywords(text)
    if (recentSettledLines.size >= 5) {
      recentSettledLines.removeFirst()
    }
    recentSettledLines.addLast(text)
    latestPartial = ""

    NavaLiveCaptionState.listener?.onFinal(text, isNewTurn, matched)
    mainHandler.post { renderOverlayCaption() }
    maybeUpdateNotification(text, force = true)
  }

  private fun checkKeywords(text: String): List<String> {
    val matched = NavaLiveCaptionState.findMatchedKeywords(text, config.keywords)
    if (matched.isEmpty()) return emptyList()

    val now = System.currentTimeMillis()
    for (kw in matched) {
      val prev = lastKeywordFireMs[kw] ?: 0L
      if (now - prev >= KEYWORD_COOLDOWN_MS) {
        lastKeywordFireMs[kw] = now
        if (config.keywordVibration) {
          triggerKeywordVibration()
        }
        postKeywordAlertNotification(kw, text)
        NavaLiveCaptionState.listener?.onKeywordAlert(kw)
        mainHandler.post { flashOverlayBorder() }
        break
      }
    }
    return matched
  }

  private fun triggerKeywordVibration() {
    try {
      val pattern = longArrayOf(0, 140, 80, 180, 80, 260)
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
        val vm = getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as VibratorManager
        vm.defaultVibrator.vibrate(VibrationEffect.createWaveform(pattern, -1))
      } else {
        @Suppress("DEPRECATION")
        val vibrator = getSystemService(Context.VIBRATOR_SERVICE) as Vibrator
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
          vibrator.vibrate(VibrationEffect.createWaveform(pattern, -1))
        } else {
          @Suppress("DEPRECATION")
          vibrator.vibrate(pattern, -1)
        }
      }
    } catch (_: Exception) {
      // ignore vibrator error
    }
  }

  private fun postKeywordAlertNotification(keyword: String, contextText: String) {
    try {
      val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
      val openIntent = packageManager.getLaunchIntentForPackage(packageName)?.apply {
        flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_NEW_TASK
      }
      val pending = PendingIntent.getActivity(
        this,
        901,
        openIntent,
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
      )
      val notif = NotificationCompat.Builder(this, CHANNEL_ALERT)
        .setSmallIcon(resolveTileIconRes())
        .setContentTitle("کلمه کلیدی شنیده شد: «$keyword»")
        .setContentText(contextText.take(120))
        .setPriority(NotificationCompat.PRIORITY_HIGH)
        .setAutoCancel(true)
        .setContentIntent(pending)
        .build()
      nm.notify(NOTIF_ALERT_BASE_ID + (keyword.hashCode() and 0x7f), notif)
    } catch (_: Exception) {
      // Non-fatal if POST_NOTIFICATIONS is denied
    }
  }

  private fun maybeUpdateNotification(text: String, force: Boolean = false) {
    val now = System.currentTimeMillis()
    if (!force && now - lastNotifUpdateMs < 900L) return
    lastNotifUpdateMs = now
    try {
      val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
      nm.notify(NOTIF_LIVE_ID, buildLiveNotification(currentMode, text.take(140)))
    } catch (_: Exception) {
      // ignore
    }
  }

  private fun buildLiveNotification(mode: String, bodyText: String): Notification {
    val openIntent = packageManager.getLaunchIntentForPackage(packageName)?.apply {
      flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_NEW_TASK
    }
    val openPending = PendingIntent.getActivity(
      this,
      100,
      openIntent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )

    val stopIntent = Intent(this, NavaLiveCaptionService::class.java).apply {
      action = ACTION_STOP
    }
    val stopPending = PendingIntent.getService(
      this,
      101,
      stopIntent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )

    val title = if (mode == "internal") {
      "نوا · زیرنویس صدای داخلی گوشی"
    } else {
      "نوا · زیرنویس زنده (میکروفون)"
    }

    return NotificationCompat.Builder(this, CHANNEL_LIVE)
      .setSmallIcon(resolveTileIconRes())
      .setContentTitle(title)
      .setContentText(bodyText)
      .setStyle(NotificationCompat.BigTextStyle().bigText(bodyText))
      .setOngoing(true)
      .setSilent(true)
      .setCategory(NotificationCompat.CATEGORY_SERVICE)
      .setContentIntent(openPending)
      .addAction(0, "توقف", stopPending)
      .build()
  }

  private fun createNotificationChannels() {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
      val liveChannel = NotificationChannel(
        CHANNEL_LIVE,
        "زیرنویس زنده نوا",
        NotificationManager.IMPORTANCE_LOW,
      ).apply {
        description = "نمایش وضعیت زیرنویس زنده آفلاین در پس‌زمینه"
        setShowBadge(false)
      }
      val alertChannel = NotificationChannel(
        CHANNEL_ALERT,
        "هشدار نام و کلمات کلیدی",
        NotificationManager.IMPORTANCE_HIGH,
      ).apply {
        description = "اعلان فوری هنگام شنیده شدن نام یا کلمات مهم شما"
        enableVibration(true)
      }
      nm.createNotificationChannel(liveChannel)
      nm.createNotificationChannel(alertChannel)
    }
  }

  // ---- Floating Karo Live-Caption Overlay ----

  private fun canDrawOverlays(): Boolean {
    return Build.VERSION.SDK_INT < Build.VERSION_CODES.M || Settings.canDrawOverlays(this)
  }

  @SuppressLint("ClickableViewAccessibility")
  private fun ensureOverlayShown() {
    if (!canDrawOverlays()) return
    if (overlayRoot != null) {
      updateOverlayHeader()
      return
    }

    val wm = getSystemService(Context.WINDOW_SERVICE) as WindowManager
    windowManager = wm
    val dm = resources.displayMetrics
    val density = dm.density
    fun dp(v: Int): Int = (v * density).toInt()

    val root = LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
      layoutDirection = View.LAYOUT_DIRECTION_RTL
      setPadding(dp(14), dp(10), dp(14), dp(12))
      elevation = dp(10).toFloat()
    }

    val bg = GradientDrawable().apply {
      shape = GradientDrawable.RECTANGLE
      cornerRadius = dp(20).toFloat()
      setColor(Color.parseColor("#EB0B0B0D"))
      setStroke(dp(1), Color.parseColor("#44DEDBC8"))
    }
    root.background = bg
    overlayBackground = bg

    // Top control strip (drag handle + source badge + A- / A+ / Open / Close)
    val header = LinearLayout(this).apply {
      orientation = LinearLayout.HORIZONTAL
      gravity = Gravity.CENTER_VERTICAL
      layoutDirection = View.LAYOUT_DIRECTION_RTL
    }

    val dot = View(this).apply {
      background = GradientDrawable().apply {
        shape = GradientDrawable.OVAL
        setColor(Color.parseColor("#E59A1A"))
      }
    }
    header.addView(dot, LinearLayout.LayoutParams(dp(8), dp(8)).apply {
      marginEnd = dp(7)
    })

    val modeTv = TextView(this).apply {
      setTextColor(Color.parseColor("#DEDBC8"))
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
      typeface = dastkhatBold ?: Typeface.DEFAULT_BOLD
      text = if (currentMode == "internal") "نوا · صدای گوشی" else "نوا · میکروفون"
    }
    overlayModeLabel = modeTv
    header.addView(modeTv, LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f))

    fun makeActionBtn(label: String, textColor: Int, bgHex: String, onClick: () -> Unit): TextView {
      return TextView(this).apply {
        text = label
        setTextColor(textColor)
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
        typeface = dastkhatBold ?: Typeface.DEFAULT_BOLD
        gravity = Gravity.CENTER
        setPadding(dp(9), dp(4), dp(9), dp(4))
        background = GradientDrawable().apply {
          shape = GradientDrawable.RECTANGLE
          cornerRadius = dp(999).toFloat()
          setColor(Color.parseColor(bgHex))
        }
        setOnClickListener { onClick() }
      }
    }

    val btnSmaller = makeActionBtn("آ-", Color.parseColor("#F4F2EA"), "#26FFFFFF") {
      val next = (config.fontSize - 2).coerceAtLeast(14)
      config = config.copy(fontSize = next)
      NavaLiveCaptionState.saveOverlayFontSize(this, next)
      overlayTextView?.setTextSize(TypedValue.COMPLEX_UNIT_SP, next.toFloat())
    }
    header.addView(btnSmaller, LinearLayout.LayoutParams(
      LinearLayout.LayoutParams.WRAP_CONTENT,
      LinearLayout.LayoutParams.WRAP_CONTENT,
    ).apply { marginStart = dp(5) })

    val btnLarger = makeActionBtn("آ+", Color.parseColor("#F4F2EA"), "#26FFFFFF") {
      val next = (config.fontSize + 2).coerceAtMost(34)
      config = config.copy(fontSize = next)
      NavaLiveCaptionState.saveOverlayFontSize(this, next)
      overlayTextView?.setTextSize(TypedValue.COMPLEX_UNIT_SP, next.toFloat())
    }
    header.addView(btnLarger, LinearLayout.LayoutParams(
      LinearLayout.LayoutParams.WRAP_CONTENT,
      LinearLayout.LayoutParams.WRAP_CONTENT,
    ).apply { marginStart = dp(5) })

    val btnOpen = makeActionBtn("باز", Color.parseColor("#160D00"), "#E59A1A") {
      val launch = packageManager.getLaunchIntentForPackage(packageName)?.apply {
        flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_NEW_TASK
      }
      if (launch != null) startActivity(launch)
    }
    header.addView(btnOpen, LinearLayout.LayoutParams(
      LinearLayout.LayoutParams.WRAP_CONTENT,
      LinearLayout.LayoutParams.WRAP_CONTENT,
    ).apply { marginStart = dp(5) })

    val btnClose = makeActionBtn("✕", Color.parseColor("#FFFFFF"), "#CCDC2626") {
      stopEverything()
      stopSelf()
    }
    header.addView(btnClose, LinearLayout.LayoutParams(
      LinearLayout.LayoutParams.WRAP_CONTENT,
      LinearLayout.LayoutParams.WRAP_CONTENT,
    ).apply { marginStart = dp(5) })

    root.addView(header, LinearLayout.LayoutParams(
      LinearLayout.LayoutParams.MATCH_PARENT,
      LinearLayout.LayoutParams.WRAP_CONTENT,
    ))

    // Divider
    val divider = View(this).apply {
      setBackgroundColor(Color.parseColor("#24FFFFFF"))
    }
    root.addView(divider, LinearLayout.LayoutParams(
      LinearLayout.LayoutParams.MATCH_PARENT,
      dp(1),
    ).apply {
      topMargin = dp(8)
      bottomMargin = dp(8)
    })

    // Scrolling caption body
    val scroll = ScrollView(this).apply {
      isVerticalScrollBarEnabled = false
      overScrollMode = View.OVER_SCROLL_NEVER
    }
    val captionTv = TextView(this).apply {
      setTextColor(Color.parseColor("#F4F2EA"))
      setTextSize(TypedValue.COMPLEX_UNIT_SP, config.fontSize.toFloat())
      typeface = dastkhatMedium ?: Typeface.DEFAULT
      setLineSpacing(dp(4).toFloat(), 1.12f)
      textDirection = View.TEXT_DIRECTION_RTL
      gravity = Gravity.START
    }
    scroll.addView(captionTv, LinearLayout.LayoutParams(
      LinearLayout.LayoutParams.MATCH_PARENT,
      LinearLayout.LayoutParams.WRAP_CONTENT,
    ))
    root.addView(scroll, LinearLayout.LayoutParams(
      LinearLayout.LayoutParams.MATCH_PARENT,
      dp(118),
    ))

    overlayScrollView = scroll
    overlayTextView = captionTv

    val overlayWidth = min((dm.widthPixels * 0.92f).toInt(), dp(420))
    val layoutType = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
    } else {
      @Suppress("DEPRECATION")
      WindowManager.LayoutParams.TYPE_PHONE
    }

    val params = WindowManager.LayoutParams(
      overlayWidth,
      WindowManager.LayoutParams.WRAP_CONTENT,
      layoutType,
      WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
      PixelFormat.TRANSLUCENT,
    ).apply {
      gravity = Gravity.TOP or Gravity.CENTER_HORIZONTAL
      x = 0
      y = config.overlayY.coerceIn(dp(40), (dm.heightPixels * 0.72f).toInt())
    }
    overlayParams = params

    // Smooth vertical drag on the overlay container
    var startY = 0
    var startTouchY = 0f
    val dragListener = View.OnTouchListener { _, event ->
      when (event.action) {
        MotionEvent.ACTION_DOWN -> {
          startY = params.y
          startTouchY = event.rawY
          true
        }
        MotionEvent.ACTION_MOVE -> {
          val nextY = (startY + (event.rawY - startTouchY).toInt())
            .coerceIn(dp(32), (dm.heightPixels * 0.78f).toInt())
          params.y = nextY
          try {
            wm.updateViewLayout(root, params)
          } catch (_: Exception) {}
          true
        }
        MotionEvent.ACTION_UP -> {
          NavaLiveCaptionState.saveOverlayY(this, params.y)
          true
        }
        else -> false
      }
    }
    header.setOnTouchListener(dragListener)
    root.setOnTouchListener(dragListener)

    try {
      wm.addView(root, params)
      overlayRoot = root
    } catch (e: Exception) {
      Log.e(TAG, "WindowManager.addView failed: ${e.message}", e)
      overlayRoot = null
    }
  }

  private fun updateOverlayHeader() {
    overlayModeLabel?.text = if (currentMode == "internal") {
      "نوا · صدای گوشی"
    } else {
      "نوا · میکروفون"
    }
  }

  private fun renderOverlayCaption(placeholder: String? = null) {
    val tv = overlayTextView ?: return
    if (placeholder != null && recentSettledLines.isEmpty() && latestPartial.isEmpty()) {
      tv.setTextColor(Color.parseColor("#9E9B90"))
      tv.text = placeholder
      return
    }

    val builder = SpannableStringBuilder()
    for ((idx, line) in recentSettledLines.withIndex()) {
      if (idx > 0) builder.append("\n")
      val start = builder.length
      builder.append(line)
      builder.setSpan(
        ForegroundColorSpan(Color.parseColor("#F4F2EA")),
        start,
        builder.length,
        Spanned.SPAN_EXCLUSIVE_EXCLUSIVE,
      )
    }

    if (latestPartial.isNotEmpty()) {
      if (builder.isNotEmpty()) builder.append("\n")
      val pStart = builder.length
      builder.append(latestPartial)
      builder.setSpan(
        ForegroundColorSpan(Color.parseColor("#DEDBC8")),
        pStart,
        builder.length,
        Spanned.SPAN_EXCLUSIVE_EXCLUSIVE,
      )
      val cStart = builder.length
      builder.append(" ▍")
      builder.setSpan(
        ForegroundColorSpan(Color.parseColor("#E59A1A")),
        cStart,
        builder.length,
        Spanned.SPAN_EXCLUSIVE_EXCLUSIVE,
      )
    }

    if (builder.isEmpty()) {
      tv.setTextColor(Color.parseColor("#9E9B90"))
      tv.text = if (currentMode == "internal") {
        "در حال شنیدن صدای گوشی..."
      } else {
        "در حال شنیدن..."
      }
    } else {
      tv.text = builder
    }

    overlayScrollView?.post {
      overlayScrollView?.fullScroll(View.FOCUS_DOWN)
    }
  }

  private fun flashOverlayBorder() {
    val bg = overlayBackground ?: return
    val density = resources.displayMetrics.density
    bg.setStroke((2.5f * density).toInt(), Color.parseColor("#E59A1A"))
    mainHandler.postDelayed({
      bg.setStroke((1f * density).toInt(), Color.parseColor("#44DEDBC8"))
    }, 2000L)
  }

  private fun removeOverlay() {
    val root = overlayRoot ?: return
    try {
      windowManager?.removeView(root)
    } catch (_: Exception) {
    }
    overlayRoot = null
    overlayBackground = null
    overlayModeLabel = null
    overlayTextView = null
    overlayScrollView = null
    overlayParams = null
  }

  private fun loadFonts() {
    try {
      val medId = resources.getIdentifier("dastkhat_fa_num_medium", "font", packageName)
      if (medId != 0) dastkhatMedium = ResourcesCompat.getFont(this, medId)
      val boldId = resources.getIdentifier("dastkhat_fa_num_bold", "font", packageName)
      if (boldId != 0) dastkhatBold = ResourcesCompat.getFont(this, boldId)
    } catch (_: Exception) {
      // Fallback gracefully to system typeface
    }
  }

  private fun resolveTileIconRes(): Int {
    val id = resources.getIdentifier("ic_nava_tile", "drawable", packageName)
    return if (id != 0) id else applicationInfo.icon
  }

  private fun stopCaptureOnly() {
    running.set(false)
    val t = workerThread
    workerThread = null
    if (t != null && t !== Thread.currentThread()) {
      try {
        t.join(1200)
      } catch (_: InterruptedException) {
      }
    }
    cleanupAudioAndRecognizer()
  }

  private fun cleanupAudioAndRecognizer() {
    try {
      audioRecord?.stop()
    } catch (_: Exception) {}
    try {
      audioRecord?.release()
    } catch (_: Exception) {}
    audioRecord = null

    try {
      val cb = mediaProjectionCallback
      if (cb != null) mediaProjection?.unregisterCallback(cb)
      mediaProjection?.stop()
    } catch (_: Exception) {}
    mediaProjectionCallback = null
    mediaProjection = null

    try {
      stream?.release()
    } catch (_: Exception) {}
    stream = null

    try {
      recognizer?.release()
    } catch (_: Exception) {}
    recognizer = null
  }

  private fun stopEverything() {
    stopCaptureOnly()
    mainHandler.post { removeOverlay() }
    try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
        stopForeground(STOP_FOREGROUND_REMOVE)
      } else {
        @Suppress("DEPRECATION")
        stopForeground(true)
      }
    } catch (_: Exception) {}
    NavaLiveCaptionState.notifyState(this, running = false, mode = "idle", overlay = false)
  }

  override fun onDestroy() {
    stopEverything()
    super.onDestroy()
  }
}
