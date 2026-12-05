package expo.modules.hapticnotifications

import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.PowerManager
import android.provider.Settings
import android.service.notification.NotificationListenerService
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

private val KNOWN_COMMUNICATION_OR_NAV_PACKAGES = setOf(
  "com.whatsapp",
  "com.whatsapp.w4b",
  "com.google.android.apps.messaging",
  "com.android.mms",
  "com.samsung.android.messaging",
  "com.google.android.dialer",
  "com.android.dialer",
  "com.samsung.android.dialer",
  "com.google.android.apps.maps",
  "com.waze",
  "com.google.android.calendar",
  "org.telegram.messenger",
  "org.thoughtcrime.securesms",
  "com.Slack",
  "com.discord",
  "com.ubercab",
  "com.olacabs.customer"
)

class HapticNotificationsModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  private fun listenerComponentName(): ComponentName {
    return ComponentName(context, HapticNotificationListenerService::class.java)
  }

  private fun isNotificationAccessEnabledInternal(): Boolean {
    val enabled = Settings.Secure.getString(
      context.contentResolver,
      "enabled_notification_listeners"
    ) ?: return false

    val component = listenerComponentName()
    val flat = component.flattenToString()
    val shortFlat = component.flattenToShortString()
    return enabled.split(":").any { entry ->
      val trimmed = entry.trim()
      trimmed.equals(flat, ignoreCase = true) || trimmed.equals(shortFlat, ignoreCase = true)
    }
  }

  private fun isIgnoringBatteryOptimizationsInternal(): Boolean {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) return true
    return try {
      val pm = context.getSystemService(Context.POWER_SERVICE) as PowerManager
      pm.isIgnoringBatteryOptimizations(context.packageName)
    } catch (_: Exception) {
      false
    }
  }

  private fun buildStatusMap(): Map<String, Any?> {
    val cfg = NotificationPrefsStore.getConfig(context)
    return mapOf(
      "supported" to true,
      "permissionGranted" to isNotificationAccessEnabledInternal(),
      "serviceConnected" to NotificationBridgeHub.isServiceConnected,
      "batteryOptimizationIgnored" to isIgnoringBatteryOptimizationsInternal(),
      "monitoringEnabled" to cfg.monitoringEnabled,
      "backgroundHapticsEnabled" to cfg.backgroundHapticsEnabled,
      "emergencyPassThrough" to cfg.emergencyPassThrough,
      "monitoredPackages" to cfg.monitoredPackages.toList()
    )
  }

  override fun definition() = ModuleDefinition {
    Name("HapticNotifications")

    Events("onNotificationPosted", "onNotificationRemoved", "onListenerStateChanged")

    OnCreate {
      NotificationBridgeHub.registerModule(this@HapticNotificationsModule)
    }

    OnDestroy {
      NotificationBridgeHub.unregisterModule(this@HapticNotificationsModule)
    }

    OnStartObserving("onNotificationPosted") {
      NotificationBridgeHub.setObserving(true, this@HapticNotificationsModule)
    }

    OnStopObserving("onNotificationPosted") {
      NotificationBridgeHub.setObserving(false, this@HapticNotificationsModule)
    }

    AsyncFunction("getStatus") {
      buildStatusMap()
    }

    AsyncFunction("openNotificationAccessSettings") {
      try {
        val intent = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
          Intent(Settings.ACTION_NOTIFICATION_LISTENER_DETAIL_SETTINGS).apply {
            putExtra(
              Settings.EXTRA_NOTIFICATION_LISTENER_COMPONENT_NAME,
              listenerComponentName().flattenToString()
            )
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
          }
        } else {
          Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
          }
        }
        context.startActivity(intent)
        true
      } catch (_: Exception) {
        try {
          val fallback = Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
          }
          context.startActivity(fallback)
          true
        } catch (_: Exception) {
          try {
            val appSettings = Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS).apply {
              data = Uri.fromParts("package", context.packageName, null)
              addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            context.startActivity(appSettings)
            true
          } catch (_: Exception) {
            false
          }
        }
      }
    }

    AsyncFunction("openBatteryOptimizationSettings") {
      try {
        val intent = Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS).apply {
          addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        context.startActivity(intent)
        true
      } catch (_: Exception) {
        try {
          val fallback = Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS).apply {
            data = Uri.fromParts("package", context.packageName, null)
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
          }
          context.startActivity(fallback)
          true
        } catch (_: Exception) {
          false
        }
      }
    }

    AsyncFunction("requestRebindService") {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N && isNotificationAccessEnabledInternal()) {
        try {
          NotificationListenerService.requestRebind(listenerComponentName())
          true
        } catch (_: Exception) {
          false
        }
      } else {
        false
      }
    }

    AsyncFunction("setMonitorConfig") { config: Map<String, Any?> ->
      NotificationPrefsStore.updateConfig(context, config)
      buildStatusMap()
    }

    AsyncFunction("getInstalledApps") {
      val pm = context.packageManager
      val launchIntent = Intent(Intent.ACTION_MAIN).apply {
        addCategory(Intent.CATEGORY_LAUNCHER)
      }
      val resolved = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        pm.queryIntentActivities(launchIntent, PackageManager.ResolveInfoFlags.of(0))
      } else {
        @Suppress("DEPRECATION")
        pm.queryIntentActivities(launchIntent, 0)
      }

      val seen = HashSet<String>()
      val results = mutableListOf<Map<String, Any>>()
      for (info in resolved) {
        val pkg = info.activityInfo?.packageName ?: continue
        if (pkg == context.packageName || !seen.add(pkg)) continue
        val label = try {
          info.loadLabel(pm).toString().trim()
        } catch (_: Exception) {
          pkg
        }
        val recommended = KNOWN_COMMUNICATION_OR_NAV_PACKAGES.contains(pkg) ||
          pkg.contains("messaging") ||
          pkg.contains("dialer") ||
          pkg.contains("maps") ||
          pkg.contains("calendar")

        results.add(
          mapOf(
            "packageName" to pkg,
            "appName" to label.ifEmpty { pkg },
            "recommended" to recommended
          )
        )
      }

      results.sortedWith(
        compareByDescending<Map<String, Any>> { it["recommended"] as Boolean }
          .thenBy { (it["appName"] as String).lowercase() }
      )
    }

    AsyncFunction("drainPendingNotifications") {
      NotificationPrefsStore.drainPendingNotifications(context)
    }
  }
}
