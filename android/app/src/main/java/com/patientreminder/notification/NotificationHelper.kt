package com.patientreminder.notification

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import androidx.core.app.NotificationCompat
import com.patientreminder.MainActivity
import com.patientreminder.R
import com.patientreminder.alarm.AlarmReceiver
import com.patientreminder.alarm.ScheduledAlarmRecord
import java.text.SimpleDateFormat
import java.util.Locale
import java.util.TimeZone

object NotificationHelper {

  const val ALARM_CHANNEL_ID = "patient_alarm_channel_v1"
  const val REMINDER_NOTIFICATION_CHANNEL_ID = "patient_notification_channel_v1"
  const val ALARM_FOREGROUND_NOTIFICATION_ID = 9001

  const val EXTRA_NAV_TARGET = "nav_target"
  const val EXTRA_REMINDER_ID = "reminder_id"
  const val EXTRA_CASE_ID = "case_id"
  const val EXTRA_ANDROID_ALARM_ID = "android_alarm_id"

  fun ensureChannels(context: Context) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
      return
    }
    val manager =
      context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

    val alarmChannel = NotificationChannel(
      ALARM_CHANNEL_ID,
      "Patient Stage Alarms",
      NotificationManager.IMPORTANCE_HIGH
    ).apply {
      description = "High-priority ringing alarms for patient stage reminders"
      lockscreenVisibility = Notification.VISIBILITY_PUBLIC
      setBypassDnd(true)
      // Sound & vibration are managed directly by AlarmService MediaPlayer + Vibrator
      setSound(null, null)
      enableVibration(false)
    }

    val silentNotifChannel = NotificationChannel(
      REMINDER_NOTIFICATION_CHANNEL_ID,
      "Patient Task Notifications",
      NotificationManager.IMPORTANCE_DEFAULT
    ).apply {
      description = "Silent tray notifications for patient stage reminders"
      lockscreenVisibility = Notification.VISIBILITY_PUBLIC
      setSound(null, null)
      enableVibration(false)
    }

    manager.createNotificationChannel(alarmChannel)
    manager.createNotificationChannel(silentNotifChannel)
  }

  fun formatDueTimeForDisplay(isoUtc: String): String {
    return try {
      val parser = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss", Locale.US).apply {
        timeZone = TimeZone.getTimeZone("UTC")
      }
      val normalized = isoUtc.substringBefore(".").substringBefore("Z")
      val date = parser.parse(normalized) ?: return isoUtc
      val formatter = SimpleDateFormat("dd MMM yyyy, hh:mm a", Locale.getDefault())
      formatter.format(date)
    } catch (_: Exception) {
      isoUtc
    }
  }

  fun buildAlarmForegroundNotification(
    context: Context,
    record: ScheduledAlarmRecord
  ): Notification {
    ensureChannels(context)
    val dueDisplay = formatDueTimeForDisplay(record.dueDatetime)

    val fullScreenIntent = Intent(context, MainActivity::class.java).apply {
      action = "com.patientreminder.ACTION_OPEN_ALARM"
      flags = Intent.FLAG_ACTIVITY_NEW_TASK or
        Intent.FLAG_ACTIVITY_SINGLE_TOP or
        Intent.FLAG_ACTIVITY_CLEAR_TOP
      putExtra(EXTRA_NAV_TARGET, "AlarmScreen")
      putExtra(EXTRA_REMINDER_ID, record.reminderId)
      putExtra(EXTRA_CASE_ID, record.caseId)
      putExtra(EXTRA_ANDROID_ALARM_ID, record.androidAlarmId)
    }

    val fullScreenPendingIntent = PendingIntent.getActivity(
      context,
      record.androidAlarmId + 100000,
      fullScreenIntent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )

    val acceptIntent = Intent(context, AlarmReceiver::class.java).apply {
      action = AlarmReceiver.ACTION_ACCEPT_ALARM
      putExtra(EXTRA_REMINDER_ID, record.reminderId)
      putExtra(EXTRA_CASE_ID, record.caseId)
      putExtra(EXTRA_ANDROID_ALARM_ID, record.androidAlarmId)
    }

    val acceptPendingIntent = PendingIntent.getBroadcast(
      context,
      record.androidAlarmId + 200000,
      acceptIntent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )

    val declineIntent = Intent(context, AlarmReceiver::class.java).apply {
      action = AlarmReceiver.ACTION_DECLINE_ALARM
      putExtra(EXTRA_REMINDER_ID, record.reminderId)
      putExtra(EXTRA_CASE_ID, record.caseId)
      putExtra(EXTRA_ANDROID_ALARM_ID, record.androidAlarmId)
    }

    val declinePendingIntent = PendingIntent.getBroadcast(
      context,
      record.androidAlarmId + 300000,
      declineIntent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )

    val retryBadge =
      if (record.ringCount > 0) " (Retry ${record.ringCount}/5)" else ""

    return NotificationCompat.Builder(context, ALARM_CHANNEL_ID)
      .setSmallIcon(R.mipmap.ic_launcher)
      .setContentTitle("${record.patientName} — ${record.stageName}$retryBadge")
      .setContentText("Due: $dueDisplay")
      .setStyle(
        NotificationCompat.BigTextStyle()
          .bigText("Patient: ${record.patientName}\nStage: ${record.stageName}\nDue: $dueDisplay")
      )
      .setPriority(NotificationCompat.PRIORITY_MAX)
      .setCategory(NotificationCompat.CATEGORY_ALARM)
      .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
      .setOngoing(true)
      .setAutoCancel(false)
      .setContentIntent(fullScreenPendingIntent)
      .setFullScreenIntent(fullScreenPendingIntent, true)
      .addAction(0, "Accept", acceptPendingIntent)
      .addAction(0, "Decline (5m)", declinePendingIntent)
      .build()
  }

  fun showSilentTaskNotification(
    context: Context,
    record: ScheduledAlarmRecord
  ) {
    ensureChannels(context)
    val dueDisplay = formatDueTimeForDisplay(record.dueDatetime)

    val openCaseIntent = Intent(context, MainActivity::class.java).apply {
      action = "com.patientreminder.ACTION_OPEN_CASE"
      flags = Intent.FLAG_ACTIVITY_NEW_TASK or
        Intent.FLAG_ACTIVITY_SINGLE_TOP or
        Intent.FLAG_ACTIVITY_CLEAR_TOP
      putExtra(EXTRA_NAV_TARGET, "CaseDetails")
      putExtra(EXTRA_CASE_ID, record.caseId)
      putExtra(EXTRA_REMINDER_ID, record.reminderId)
    }

    val pendingIntent = PendingIntent.getActivity(
      context,
      record.androidAlarmId + 400000,
      openCaseIntent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )

    val notification = NotificationCompat.Builder(
      context,
      REMINDER_NOTIFICATION_CHANNEL_ID
    )
      .setSmallIcon(R.mipmap.ic_launcher)
      .setContentTitle("${record.patientName} — ${record.stageName}")
      .setContentText("Due: $dueDisplay")
      .setStyle(
        NotificationCompat.BigTextStyle()
          .bigText("Patient: ${record.patientName}\nStage: ${record.stageName}\nDue: $dueDisplay")
      )
      .setPriority(NotificationCompat.PRIORITY_DEFAULT)
      .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
      .setSilent(true)
      .setAutoCancel(true)
      .setContentIntent(pendingIntent)
      .build()

    val manager =
      context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    manager.notify(record.androidAlarmId, notification)
  }

  fun cancelAlarmNotification(context: Context) {
    val manager =
      context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    manager.cancel(ALARM_FOREGROUND_NOTIFICATION_ID)
  }
}
