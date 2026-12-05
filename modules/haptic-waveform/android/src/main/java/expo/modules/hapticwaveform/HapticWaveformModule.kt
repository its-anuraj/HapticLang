package expo.modules.hapticwaveform

import android.content.Context
import android.os.Build
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class HapticWaveformModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  private fun getVibrator(): Vibrator {
    return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      val manager = context.getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as VibratorManager
      manager.defaultVibrator
    } else {
      @Suppress("DEPRECATION")
      context.getSystemService(Context.VIBRATOR_SERVICE) as Vibrator
    }
  }

  override fun definition() = ModuleDefinition {
    Name("HapticWaveform")

    Function("getCapabilities") {
      val vibrator = getVibrator()
      val hasVibrator = vibrator.hasVibrator()
      val hasAmplitudeControl =
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && hasVibrator) {
          vibrator.hasAmplitudeControl()
        } else {
          false
        }

      mapOf(
        "hasVibrator" to hasVibrator,
        "hasAmplitudeControl" to hasAmplitudeControl,
        "supportsWaveform" to hasVibrator,
        "sdkInt" to Build.VERSION.SDK_INT
      )
    }

    Function("playWaveform") { timings: List<Double>, amplitudes: List<Int>, repeatIndex: Int ->
      val vibrator = getVibrator()
      if (!vibrator.hasVibrator()) {
        return@Function false
      }
      if (timings.isEmpty() || timings.size != amplitudes.size) {
        return@Function false
      }

      // Prevent overlapping vibrations on rapid user taps
      try {
        vibrator.cancel()
      } catch (_: SecurityException) {
        return@Function false
      }

      val cleanTimings = LongArray(timings.size) { idx ->
        timings[idx].toLong().coerceAtLeast(0L)
      }
      val cleanAmps = IntArray(amplitudes.size) { idx ->
        amplitudes[idx].coerceIn(0, 255)
      }

      try {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
          if (vibrator.hasAmplitudeControl()) {
            val effect = VibrationEffect.createWaveform(cleanTimings, cleanAmps, repeatIndex)
            vibrator.vibrate(effect)
            return@Function true
          }

          // Device lacks amplitude control: convert to alternating [wait, vibrate, wait, vibrate...]
          val alternating = toAlternatingTimings(cleanTimings, cleanAmps)
          if (alternating.size <= 1) {
            return@Function false
          }
          val effect = VibrationEffect.createWaveform(alternating, repeatIndex)
          vibrator.vibrate(effect)
          return@Function true
        }

        val alternating = toAlternatingTimings(cleanTimings, cleanAmps)
        if (alternating.size <= 1) {
          return@Function false
        }
        @Suppress("DEPRECATION")
        vibrator.vibrate(alternating, repeatIndex)
        true
      } catch (_: Exception) {
        false
      }
    }

    Function("cancel") {
      try {
        val vibrator = getVibrator()
        if (vibrator.hasVibrator()) {
          vibrator.cancel()
        }
        true
      } catch (_: Exception) {
        false
      }
    }
  }

  /**
   * Converts arbitrary (duration, amplitude) segment pairs into Android's legacy
   * alternating [offMs, onMs, offMs, onMs, ...] array so adjacent pulses/pauses
   * collapse properly without timing drift.
   */
  private fun toAlternatingTimings(timings: LongArray, amplitudes: IntArray): LongArray {
    val result = mutableListOf<Long>()
    // Start with off=0 so first active pulse fires immediately if first non-zero segment is active
    var initialized = false
    var expectingOn = false
    var accumulator = 0L

    for (i in timings.indices) {
      val duration = timings[i]
      if (duration <= 0L) continue
      val isOn = amplitudes[i] > 0

      if (!initialized) {
        initialized = true
        if (isOn) {
          result.add(0L) // initial wait = 0ms
          accumulator = duration
          expectingOn = true
        } else {
          accumulator = duration
          expectingOn = false
        }
      } else if (isOn == expectingOn) {
        accumulator += duration
      } else {
        result.add(accumulator)
        accumulator = duration
        expectingOn = isOn
      }
    }

    if (accumulator > 0L) {
      result.add(accumulator)
    }

    return result.toLongArray()
  }
}
