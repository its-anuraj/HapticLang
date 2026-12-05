package expo.modules.hapticnotifications

import android.content.Context
import android.content.SharedPreferences
import org.json.JSONArray
import org.json.JSONObject
import java.util.Calendar

data class NativeMonitorConfig(
  val monitoringEnabled: Boolean,
  val backgroundHapticsEnabled: Boolean,
  val emergencyPassThrough: Boolean,
  val vibrationEnabled: Boolean,
  val vibrationStrength: Double,
  val patternSpeed: String,
  val quietHoursEnabled: Boolean,
  val quietHoursStartHour: Int,
  val quietHoursEndHour: Int,
  val emergencyOverrideQuietHours: Boolean,
  val monitoredPackages: Set<String>
)

/**
 * SharedPreferences-backed configuration and pending event buffer so the
 * NotificationListenerService works reliably even when the React Native UI is closed.
 */
object NotificationPrefsStore {
  private const val PREFS_NAME = "hapticlang_notification_prefs"
  private const val KEY_MONITORING_ENABLED = "monitoring_enabled"
  private const val KEY_BG_HAPTICS_ENABLED = "bg_haptics_enabled"
  private const val KEY_EMERGENCY_PASSTHROUGH = "emergency_passthrough"
  private const val KEY_VIBRATION_ENABLED = "vibration_enabled"
  private const val KEY_VIBRATION_STRENGTH = "vibration_strength"
  private const val KEY_PATTERN_SPEED = "pattern_speed"
  private const val KEY_QUIET_HOURS_ENABLED = "quiet_hours_enabled"
  private const val KEY_QUIET_START = "quiet_start_hour"
  private const val KEY_QUIET_END = "quiet_end_hour"
  private const val KEY_EMERGENCY_OVERRIDE_QUIET = "emergency_override_quiet"
  private const val KEY_MONITORED_PACKAGES = "monitored_packages"
  private const val KEY_PENDING_QUEUE = "pending_notifications_json"
  private const val MAX_PENDING = 40

  private fun prefs(context: Context): SharedPreferences {
    return context.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
  }

  fun getConfig(context: Context): NativeMonitorConfig {
    val p = prefs(context)
    val packages = p.getStringSet(KEY_MONITORED_PACKAGES, emptySet())?.toSet() ?: emptySet()
    return NativeMonitorConfig(
      monitoringEnabled = p.getBoolean(KEY_MONITORING_ENABLED, true),
      backgroundHapticsEnabled = p.getBoolean(KEY_BG_HAPTICS_ENABLED, true),
      emergencyPassThrough = p.getBoolean(KEY_EMERGENCY_PASSTHROUGH, true),
      vibrationEnabled = p.getBoolean(KEY_VIBRATION_ENABLED, true),
      vibrationStrength = p.getFloat(KEY_VIBRATION_STRENGTH, 1.0f).toDouble(),
      patternSpeed = p.getString(KEY_PATTERN_SPEED, "normal") ?: "normal",
      quietHoursEnabled = p.getBoolean(KEY_QUIET_HOURS_ENABLED, false),
      quietHoursStartHour = p.getInt(KEY_QUIET_START, 22),
      quietHoursEndHour = p.getInt(KEY_QUIET_END, 7),
      emergencyOverrideQuietHours = p.getBoolean(KEY_EMERGENCY_OVERRIDE_QUIET, true),
      monitoredPackages = packages
    )
  }

  fun updateConfig(context: Context, map: Map<String, Any?>) {
    val p = prefs(context)
    val editor = p.edit()

    (map["monitoringEnabled"] as? Boolean)?.let { editor.putBoolean(KEY_MONITORING_ENABLED, it) }
    (map["backgroundHapticsEnabled"] as? Boolean)?.let { editor.putBoolean(KEY_BG_HAPTICS_ENABLED, it) }
    (map["emergencyPassThrough"] as? Boolean)?.let { editor.putBoolean(KEY_EMERGENCY_PASSTHROUGH, it) }
    (map["vibrationEnabled"] as? Boolean)?.let { editor.putBoolean(KEY_VIBRATION_ENABLED, it) }
    (map["vibrationStrength"] as? Number)?.let {
      editor.putFloat(KEY_VIBRATION_STRENGTH, it.toFloat().coerceIn(0.4f, 1.0f))
    }
    (map["patternSpeed"] as? String)?.let {
      if (it == "slow" || it == "normal" || it == "fast") {
        editor.putString(KEY_PATTERN_SPEED, it)
      }
    }
    (map["quietHoursEnabled"] as? Boolean)?.let { editor.putBoolean(KEY_QUIET_HOURS_ENABLED, it) }
    (map["quietHoursStartHour"] as? Number)?.let {
      editor.putInt(KEY_QUIET_START, it.toInt().coerceIn(0, 23))
    }
    (map["quietHoursEndHour"] as? Number)?.let {
      editor.putInt(KEY_QUIET_END, it.toInt().coerceIn(0, 23))
    }
    (map["emergencyOverrideQuietHours"] as? Boolean)?.let {
      editor.putBoolean(KEY_EMERGENCY_OVERRIDE_QUIET, it)
    }

    val rawPackages = map["monitoredPackages"] as? List<*>
    if (rawPackages != null) {
      val cleanSet = rawPackages.mapNotNull { it as? String }.filter { it.isNotBlank() }.toSet()
      editor.putStringSet(KEY_MONITORED_PACKAGES, cleanSet)
    }

    editor.apply()
  }

  fun isQuietHoursBlocked(config: NativeMonitorConfig, isEmergency: Boolean): Boolean {
    if (!config.quietHoursEnabled) return false
    if (isEmergency && config.emergencyOverrideQuietHours) return false
    val hour = Calendar.getInstance().get(Calendar.HOUR_OF_DAY)
    val start = config.quietHoursStartHour
    val end = config.quietHoursEndHour
    if (start == end) return false
    return if (start < end) {
      hour in start until end
    } else {
      hour >= start || hour < end
    }
  }

  @Synchronized
  fun enqueuePendingNotification(context: Context, payload: Map<String, Any?>) {
    val p = prefs(context)
    val currentRaw = p.getString(KEY_PENDING_QUEUE, "[]") ?: "[]"
    val arr = try {
      JSONArray(currentRaw)
    } catch (_: Exception) {
      JSONArray()
    }

    val obj = JSONObject()
    payload.forEach { (key, value) ->
      when (value) {
        is List<*> -> obj.put(key, JSONArray(value))
        else -> obj.put(key, value ?: JSONObject.NULL)
      }
    }
    arr.put(obj)

    val trimmed = JSONArray()
    val startIdx = (arr.length() - MAX_PENDING).coerceAtLeast(0)
    for (i in startIdx until arr.length()) {
      trimmed.put(arr.getJSONObject(i))
    }

    p.edit().putString(KEY_PENDING_QUEUE, trimmed.toString()).apply()
  }

  @Synchronized
  fun drainPendingNotifications(context: Context): List<Map<String, Any?>> {
    val p = prefs(context)
    val currentRaw = p.getString(KEY_PENDING_QUEUE, "[]") ?: "[]"
    p.edit().remove(KEY_PENDING_QUEUE).apply()

    val arr = try {
      JSONArray(currentRaw)
    } catch (_: Exception) {
      return emptyList()
    }

    val list = mutableListOf<Map<String, Any?>>()
    for (i in 0 until arr.length()) {
      val obj = arr.optJSONObject(i) ?: continue
      val map = mutableMapOf<String, Any?>()
      val keys = obj.keys()
      while (keys.hasNext()) {
        val k = keys.next()
        val v = obj.opt(k)
        map[k] = when (v) {
          JSONObject.NULL -> null
          is JSONArray -> (0 until v.length()).mapNotNull { idx -> v.optString(idx, null) }
          else -> v
        }
      }
      list.add(map)
    }
    return list
  }
}
