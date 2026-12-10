package ir.nimruz.nava

import android.Manifest
import android.annotation.SuppressLint
import android.app.PendingIntent
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.provider.Settings
import android.service.quicksettings.Tile
import android.service.quicksettings.TileService
import androidx.annotation.RequiresApi
import androidx.core.content.ContextCompat

@RequiresApi(Build.VERSION_CODES.N)
class NavaQuickTileService : TileService() {

  override fun onStartListening() {
    super.onStartListening()
    syncTileUi()
  }

  override fun onClick() {
    super.onClick()
    if (NavaLiveCaptionState.isRunning) {
      val stopIntent = Intent(this, NavaLiveCaptionService::class.java).apply {
        action = NavaLiveCaptionService.ACTION_STOP
      }
      startService(stopIntent)
      updateTileState(active = false, subtitle = "خاموش")
      return
    }

    val micGranted = ContextCompat.checkSelfPermission(
      this,
      Manifest.permission.RECORD_AUDIO,
    ) == PackageManager.PERMISSION_GRANTED

    if (!micGranted) {
      openNavaApp()
      return
    }

    val overlayAllowed = Build.VERSION.SDK_INT < Build.VERSION_CODES.M || Settings.canDrawOverlays(this)
    val startIntent = Intent(this, NavaLiveCaptionService::class.java).apply {
      action = NavaLiveCaptionService.ACTION_START_MIC
      putExtra(NavaLiveCaptionService.EXTRA_SHOW_OVERLAY, overlayAllowed)
    }
    ContextCompat.startForegroundService(this, startIntent)
    updateTileState(active = true, subtitle = "میکروفون")
  }

  private fun syncTileUi() {
    val active = NavaLiveCaptionState.isRunning
    val subtitle = when {
      !active -> "خاموش"
      NavaLiveCaptionState.currentMode == "internal" -> "صدای گوشی"
      else -> "میکروفون"
    }
    updateTileState(active = active, subtitle = subtitle)
  }

  private fun updateTileState(active: Boolean, subtitle: String) {
    val tile = qsTile ?: return
    tile.state = if (active) Tile.STATE_ACTIVE else Tile.STATE_INACTIVE
    tile.label = "زیرنویس نوا"
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      tile.subtitle = subtitle
    }
    tile.updateTile()
  }

  @SuppressLint("StartActivityAndCollapseDeprecated")
  private fun openNavaApp() {
    val launch = packageManager.getLaunchIntentForPackage(packageName)?.apply {
      flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP
    } ?: return

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
      val pending = PendingIntent.getActivity(
        this,
        4501,
        launch,
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
      )
      startActivityAndCollapse(pending)
    } else {
      @Suppress("DEPRECATION")
      startActivityAndCollapse(launch)
    }
  }
}
