package expo.modules.hapticnotifications

import android.content.Context
import android.media.AudioAttributes
import android.os.Build
import android.os.VibrationAttributes
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import java.lang.ref.WeakReference
import java.util.concurrent.ConcurrentHashMap

/**
 * Coordinates live events between Android's NotificationListenerService and Expo's JS bridge,
 * deduplicates rapid re-posts, and provides deterministic non-directional background fallback
 * vibrations only when the React Native JS bridge is inactive.
 */
object NotificationBridgeHub {
  @Volatile
  var isServiceConnected: Boolean = false

  @Volatile
  private var moduleRef: WeakReference<HapticNotificationsModule>? = null

  @Volatile
  private var observingJsEvents: Boolean = false

  private val recentFingerprints = ConcurrentHashMap<String, Long>()
  private const val DEDUP_WINDOW_MS = 12_000L

  fun registerModule(module: HapticNotificationsModule) {
    moduleRef = WeakReference(module)
  }

  fun unregisterModule(module: HapticNotificationsModule) {
    if (moduleRef?.get() === module) {
      moduleRef = null
      observingJsEvents = false
    }
  }

  fun setObserving(active: Boolean, module: HapticNotificationsModule) {
    moduleRef = WeakReference(module)
    observingJsEvents = active
  }

  fun hasActiveJsBridge(): Boolean {
    return observingJsEvents && moduleRef?.get() != null
  }

  fun emitPostedIfListening(payload: Map<String, Any?>): Boolean {
    val mod = moduleRef?.get() ?: return false
    if (!observingJsEvents) return false
    return try {
      mod.sendEvent("onNotificationPosted", payload)
      true
    } catch (_: Exception) {
      false
    }
  }

  fun emitRemovedIfListening(payload: Map<String, Any?>): Boolean {
    val mod = moduleRef?.get() ?: return false
    if (!observingJsEvents) return false
    return try {
      mod.sendEvent("onNotificationRemoved", payload)
      true
    } catch (_: Exception) {
      false
    }
  }

  fun emitListenerStateChanged(connected: Boolean) {
    val mod = moduleRef?.get() ?: return
    if (!observingJsEvents) return
    try {
      mod.sendEvent("onListenerStateChanged", mapOf("serviceConnected" to connected))
    } catch (_: Exception) {
      // Non-fatal
    }
  }

  /**
   * Suppresses identical repeated notifications within DEDUP_WINDOW_MS.
   */
  fun isDuplicateAndRecord(fingerprint: String, nowMs: Long = System.currentTimeMillis()): Boolean {
    // Prune stale entries when map grows
    if (recentFingerprints.size > 120) {
      recentFingerprints.entries.removeIf { nowMs - it.value > DEDUP_WINDOW_MS * 2 }
    }
    val previous = recentFingerprints[fingerprint]
    if (previous != null && nowMs - previous < DEDUP_WINDOW_MS) {
      return true
    }
    recentFingerprints[fingerprint] = nowMs
    return false
  }

  /**
   * Deterministic non-directional tactile cues used strictly when the React Native JS bridge
   * is not running in memory. Never guesses LEFT/RIGHT directions from uncertain navigation text.
   */
  fun playBackgroundFallback(
    context: Context,
    config: NativeMonitorConfig,
    isEmergency: Boolean,
    category: String?,
    packageName: String
  ): String {
    if (!config.vibrationEnabled || !config.backgroundHapticsEnabled) {
      return "muted_settings"
    }
    if (NotificationPrefsStore.isQuietHoursBlocked(config, isEmergency)) {
      return "muted_quiet_hours"
    }

    val speedFactor = when (config.patternSpeed) {
      "slow" -> 1.35
      "fast" -> 0.78
      else -> 1.0
    }

    // Standard Signal timings matching TypeScript STANDARD_SIGNALS
    val (timings, amps) = when {
      isEmergency || category == "alarm" -> Pair(
        longArrayOf(85, 60, 85, 60, 260, 240, 130, 75, 130, 75, 130),
        intArrayOf(255, 0, 255, 0, 255, 0, 255, 0, 255, 0, 255)
      )
      category == "call" -> Pair(
        longArrayOf(280, 90, 280, 260, 280, 90, 280),
        intArrayOf(230, 0, 230, 0, 230, 0, 230)
      )
      category == "reminder" || category == "event" -> Pair(
        longArrayOf(140, 130, 140, 130, 260),
        intArrayOf(170, 0, 170, 0, 205)
      )
      category == "msg" || packageName.contains("whatsapp") || packageName.contains("messaging") -> Pair(
        longArrayOf(165, 115, 215),
        intArrayOf(185, 0, 200)
      )
      else -> Pair(
        longArrayOf(180, 110, 180),
        intArrayOf(185, 0, 185)
      )
    }

    val scaledTimings = LongArray(timings.size) { i ->
      (timings[i] * speedFactor).toLong().coerceIn(40L, 2000L)
    }
    val scaledAmps = IntArray(amps.size) { i ->
      if (amps[i] == 0) 0 else (amps[i] * config.vibrationStrength).toInt().coerceIn(35, 255)
    }

    return if (triggerDirectVibrator(context, scaledTimings, scaledAmps)) {
      "played_background"
    } else {
      "hardware_unavailable"
    }
  }

  fun cancelVibrator(context: Context) {
    try {
      val vibrator = getVibrator(context)
      if (vibrator.hasVibrator()) {
        vibrator.cancel()
      }
    } catch (_: Exception) {
      // Safe no-op
    }
  }

  private fun getVibrator(context: Context): Vibrator {
    return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      val mgr = context.getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as VibratorManager
      mgr.defaultVibrator
    } else {
      @Suppress("DEPRECATION")
      context.getSystemService(Context.VIBRATOR_SERVICE) as Vibrator
    }
  }

  private fun vibrateCompat(vibrator: Vibrator, effect: VibrationEffect) {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      val attrs = VibrationAttributes.Builder()
        .setUsage(VibrationAttributes.USAGE_ACCESSIBILITY)
        .build()
      vibrator.vibrate(effect, attrs)
    } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      @Suppress("DEPRECATION")
      val audioAttrs = AudioAttributes.Builder()
        .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
        .setUsage(AudioAttributes.USAGE_ASSISTANCE_ACCESSIBILITY)
        .build()
      @Suppress("DEPRECATION")
      vibrator.vibrate(effect, audioAttrs)
    }
  }

  private fun triggerDirectVibrator(
    context: Context,
    timings: LongArray,
    amplitudes: IntArray
  ): Boolean {
    return try {
      val vibrator = getVibrator(context)
      if (!vibrator.hasVibrator()) return false

      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && vibrator.hasAmplitudeControl()) {
        try {
          vibrateCompat(vibrator, VibrationEffect.createWaveform(timings, amplitudes, -1))
          return true
        } catch (_: Exception) {
          // Fall through to timing-only waveform
        }
      }

      val alternating = mutableListOf<Long>()
      alternating.add(0L)
      for (t in timings) {
        alternating.add(t)
      }
      val altArray = alternating.toLongArray()
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        vibrateCompat(vibrator, VibrationEffect.createWaveform(altArray, -1))
      } else {
        @Suppress("DEPRECATION")
        vibrator.vibrate(altArray, -1)
      }
      true
    } catch (_: Exception) {
      false
    }
  }
}
