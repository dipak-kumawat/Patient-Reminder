package com.patientreminder.alarm

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.PowerManager
import com.patientreminder.MainActivity
import com.patientreminder.notification.NotificationHelper

class AlarmReceiver : BroadcastReceiver() {

  companion object {
    const val ACTION_TRIGGER_REMINDER = "com.patientreminder.ACTION_TRIGGER_REMINDER"
    const val ACTION_ACCEPT_ALARM = "com.patientreminder.ACTION_ACCEPT_ALARM"
    const val ACTION_DECLINE_ALARM = "com.patientreminder.ACTION_DECLINE_ALARM"
    const val ACTION_DAILY_ROLLING_SYNC = "com.patientreminder.ACTION_DAILY_ROLLING_SYNC"
  }

  override fun onReceive(context: Context, intent: Intent) {
    val powerManager = context.getSystemService(Context.POWER_SERVICE) as? PowerManager
    val wakeLock = powerManager?.newWakeLock(
      PowerManager.PARTIAL_WAKE_LOCK,
      "PatientReminder:AlarmWakeLock"
    )
    wakeLock?.acquire(15_000L)

    try {
      if (intent.action == ACTION_DAILY_ROLLING_SYNC) {
        AlarmQueueManager.scheduleDailyTopUp(context)
        try {
          val syncIntent = Intent(context, RollingSyncService::class.java)
          context.startService(syncIntent)
        } catch (_: Exception) {
        }
        return
      }

      val reminderId = intent.getStringExtra(NotificationHelper.EXTRA_REMINDER_ID) ?: return

      when (intent.action) {
        ACTION_TRIGGER_REMINDER -> {
          AlarmQueueManager.handleTrigger(context, reminderId)
        }

        ACTION_ACCEPT_ALARM -> {
          val caseId = AlarmQueueManager.acceptAlarm(context, reminderId)
            ?: intent.getStringExtra(NotificationHelper.EXTRA_CASE_ID)

          AlarmQueueManager.setInitialNavigationTarget(
            context,
            screen = "CaseDetails",
            reminderId = reminderId,
            caseId = caseId
          )

          val openApp = Intent(context, MainActivity::class.java).apply {
            action = "com.patientreminder.ACTION_OPEN_CASE"
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or
              Intent.FLAG_ACTIVITY_SINGLE_TOP or
              Intent.FLAG_ACTIVITY_CLEAR_TOP
            putExtra(NotificationHelper.EXTRA_NAV_TARGET, "CaseDetails")
            putExtra(NotificationHelper.EXTRA_REMINDER_ID, reminderId)
            if (caseId != null) {
              putExtra(NotificationHelper.EXTRA_CASE_ID, caseId)
            }
          }
          context.startActivity(openApp)
        }

        ACTION_DECLINE_ALARM -> {
          AlarmQueueManager.declineOrIgnoreAlarm(context, reminderId)
        }
      }
    } finally {
      if (wakeLock?.isHeld == true) {
        wakeLock.release()
      }
    }
  }
}
