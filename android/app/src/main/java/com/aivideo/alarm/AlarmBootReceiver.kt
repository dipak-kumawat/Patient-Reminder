package com.aivideo.alarm

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import com.facebook.react.HeadlessJsTaskService

/**
 * Restores and reconciles scheduled alarms after device boot, app update,
 * manual time change, or timezone change.
 */
class AlarmBootReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent?) {
    val action = intent?.action ?: return
    val supportedActions = setOf(
      Intent.ACTION_BOOT_COMPLETED,
      Intent.ACTION_LOCKED_BOOT_COMPLETED,
      Intent.ACTION_MY_PACKAGE_REPLACED,
      Intent.ACTION_TIME_CHANGED,
      Intent.ACTION_TIMEZONE_CHANGED,
      "android.intent.action.QUICKBOOT_POWERON"
    )

    if (!supportedActions.contains(action)) {
      return
    }

    try {
      val serviceIntent = Intent(context, AlarmRescheduleService::class.java).apply {
        putExtra("action", action)
      }
      HeadlessJsTaskService.acquireWakeLockNow(context)
      context.startService(serviceIntent)
    } catch (_: Exception) {
      // Android 12+ background start restrictions may reject background services on some OEMs;
      // Notifee's native RebootReceiver still restores pending AlarmManager triggers, and JS
      // reconciles remaining state on next app launch.
    }
  }
}
