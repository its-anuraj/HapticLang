package expo.modules.hapticwaveform

import android.content.Context
import android.media.AudioAttributes
import android.os.Build
import android.os.VibrationAttributes
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class HapticWaveformModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  private val playbackLock = Any()

  private fun getVibrator(): Vibrator {
    return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      val manager = context.getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as VibratorManager
      manager.defaultVibrator
    } else {
      @Suppress("DEPRECATION")
      context.getSystemService(Context.VIBRATOR_SERVICE) as Vibrator
    }
  }

  private fun vibrateWithAccessibilityAttributes(vibrator: Vibrator, effect: VibrationEffect) {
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

  private fun executeWaveform(
    timings: List<Double>,
    amplitudes: List<Int>,
    repeatIndex: Int
  ): Map<String, Any?> {
    synchronized(playbackLock) {
      val vibrator = try {
        getVibrator()
      } catch (e: Exception) {
        return mapOf(
          "started" to false,
          "usedFallback" to false,
          "amplitudeControlUsed" to false,
          "errorCode" to "VIBRATOR_UNAVAILABLE",
          "errorMessage" to (e.message ?: "Unable to acquire Android Vibrator service")
        )
      }

      if (!vibrator.hasVibrator()) {
        return mapOf(
          "started" to false,
          "usedFallback" to false,
          "amplitudeControlUsed" to false,
          "errorCode" to "VIBRATOR_UNAVAILABLE",
          "errorMessage" to "Device does not expose an active hardware vibrator"
        )
      }

      if (timings.isEmpty() || timings.size != amplitudes.size) {
        return mapOf(
          "started" to false,
          "usedFallback" to false,
          "amplitudeControlUsed" to false,
          "errorCode" to "INVALID_WAVEFORM",
          "errorMessage" to "Waveform timings and amplitudes must be non-empty and equal length"
        )
      }

      val cleanTimingsList = mutableListOf<Long>()
      val cleanAmpsList = mutableListOf<Int>()
      var hasActivePulse = false

      for (i in timings.indices) {
        val rawDuration = timings[i]
        if (!rawDuration.isFinite() || rawDuration < 0.0) {
          return mapOf(
            "started" to false,
            "usedFallback" to false,
            "amplitudeControlUsed" to false,
            "errorCode" to "INVALID_WAVEFORM",
            "errorMessage" to "Waveform duration must be a finite non-negative number"
          )
        }
        val durationMs = rawDuration.toLong()
        if (durationMs <= 0L) {
          continue
        }
        val amp = amplitudes[i].coerceIn(0, 255)
        if (amp > 0) {
          hasActivePulse = true
        }
        cleanTimingsList.add(durationMs)
        cleanAmpsList.add(amp)
      }

      if (cleanTimingsList.isEmpty() || !hasActivePulse) {
        return mapOf(
          "started" to false,
          "usedFallback" to false,
          "amplitudeControlUsed" to false,
          "errorCode" to "INVALID_WAVEFORM",
          "errorMessage" to "Waveform must contain at least one positive-duration pulse"
        )
      }

      val cleanTimings = cleanTimingsList.toLongArray()
      val cleanAmps = cleanAmpsList.toIntArray()
      val safeRepeatIndex = if (repeatIndex < 0) -1 else repeatIndex.coerceIn(0, cleanTimings.lastIndex)

      return try {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
          // Do NOT call vibrator.cancel() right before vibrator.vibrate(...) on API 26+:
          // VibratorManagerService atomically preempts any ongoing vibration without a HAL cancel race.
          if (vibrator.hasAmplitudeControl()) {
            try {
              val effect = VibrationEffect.createWaveform(cleanTimings, cleanAmps, safeRepeatIndex)
              vibrateWithAccessibilityAttributes(vibrator, effect)
              return mapOf(
                "started" to true,
                "usedFallback" to false,
                "amplitudeControlUsed" to true,
                "errorCode" to null,
                "errorMessage" to null
              )
            } catch (_: Exception) {
              // Fall back automatically to alternating timings on OEMs whose HAL rejects amplitude arrays.
              val alternating = toAlternatingTimings(cleanTimings, cleanAmps)
              if (alternating.size <= 1) {
                return mapOf(
                  "started" to false,
                  "usedFallback" to true,
                  "amplitudeControlUsed" to false,
                  "errorCode" to "INVALID_WAVEFORM",
                  "errorMessage" to "Fallback alternating waveform has insufficient pulse data"
                )
              }
              val altRepeat = if (safeRepeatIndex < 0) -1 else 0
              val fallbackEffect = VibrationEffect.createWaveform(alternating, altRepeat)
              vibrateWithAccessibilityAttributes(vibrator, fallbackEffect)
              return mapOf(
                "started" to true,
                "usedFallback" to true,
                "amplitudeControlUsed" to false,
                "errorCode" to null,
                "errorMessage" to null
              )
            }
          } else {
            val alternating = toAlternatingTimings(cleanTimings, cleanAmps)
            if (alternating.size <= 1) {
              return mapOf(
                "started" to false,
                "usedFallback" to true,
                "amplitudeControlUsed" to false,
                "errorCode" to "INVALID_WAVEFORM",
                "errorMessage" to "Alternating timing waveform requires at least one pulse"
              )
            }
            val altRepeat = if (safeRepeatIndex < 0) -1 else 0
            val effect = VibrationEffect.createWaveform(alternating, altRepeat)
            vibrateWithAccessibilityAttributes(vibrator, effect)
            return mapOf(
              "started" to true,
              "usedFallback" to true,
              "amplitudeControlUsed" to false,
              "errorCode" to null,
              "errorMessage" to null
            )
          }
        } else {
          val alternating = toAlternatingTimings(cleanTimings, cleanAmps)
          if (alternating.size <= 1) {
            return mapOf(
              "started" to false,
              "usedFallback" to true,
              "amplitudeControlUsed" to false,
              "errorCode" to "INVALID_WAVEFORM",
              "errorMessage" to "Legacy timing waveform requires at least one pulse"
            )
          }
          val altRepeat = if (safeRepeatIndex < 0) -1 else 0
          @Suppress("DEPRECATION")
          vibrator.vibrate(alternating, altRepeat)
          return mapOf(
            "started" to true,
            "usedFallback" to true,
            "amplitudeControlUsed" to false,
            "errorCode" to null,
            "errorMessage" to null
          )
        }
      } catch (se: SecurityException) {
        mapOf(
          "started" to false,
          "usedFallback" to false,
          "amplitudeControlUsed" to false,
          "errorCode" to "NATIVE_PLAYBACK_ERROR",
          "errorMessage" to (se.message ?: "Missing VIBRATE permission")
        )
      } catch (e: Exception) {
        mapOf(
          "started" to false,
          "usedFallback" to false,
          "amplitudeControlUsed" to false,
          "errorCode" to "NATIVE_PLAYBACK_ERROR",
          "errorMessage" to (e.message ?: "Native waveform execution failed")
        )
      }
    }
  }

  override fun definition() = ModuleDefinition {
    Name("HapticWaveform")

    Function("getCapabilities") {
      try {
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
      } catch (_: Exception) {
        mapOf(
          "hasVibrator" to false,
          "hasAmplitudeControl" to false,
          "supportsWaveform" to false,
          "sdkInt" to Build.VERSION.SDK_INT
        )
      }
    }

    Function("playWaveform") { timings: List<Double>, amplitudes: List<Int>, repeatIndex: Int ->
      val result = executeWaveform(timings, amplitudes, repeatIndex)
      result["started"] == true
    }

    Function("playWaveformDetailed") { timings: List<Double>, amplitudes: List<Int>, repeatIndex: Int ->
      executeWaveform(timings, amplitudes, repeatIndex)
    }

    Function("cancel") {
      synchronized(playbackLock) {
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
  }

  companion object {
    internal fun toAlternatingTimings(timings: LongArray, amplitudes: IntArray): LongArray {
      if (timings.isEmpty() || timings.size != amplitudes.size) {
        return LongArray(0)
      }
      val result = mutableListOf<Long>()
      var expectingPulse = false

      for (i in timings.indices) {
        val duration = timings[i]
        if (duration <= 0L) continue
        val isPulse = amplitudes[i] > 0

        if (result.isEmpty()) {
          if (isPulse) {
            result.add(0L)
            result.add(duration)
            expectingPulse = false
          } else {
            result.add(duration)
            expectingPulse = true
          }
          continue
        }

        if (isPulse && expectingPulse) {
          result.add(duration)
          expectingPulse = false
        } else if (!isPulse && !expectingPulse) {
          result.add(duration)
          expectingPulse = true
        } else {
          val lastIdx = result.lastIndex
          result[lastIdx] = result[lastIdx] + duration
        }
      }

      return result.toLongArray()
    }
  }
}
