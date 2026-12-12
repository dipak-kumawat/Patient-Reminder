package com.patientreminder.alarm

import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.media.AudioAttributes
import android.media.MediaPlayer
import android.media.RingtoneManager
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import com.patientreminder.notification.NotificationHelper

class AlarmService : Service() {

  companion object {
    const val ACTION_START_RINGING = "com.patientreminder.ACTION_START_RINGING"
    private const val RING_TIMEOUT_MILLIS = 60_000L
  }

  private var mediaPlayer: MediaPlayer? = null
  private var vibrator: Vibrator? = null
  private val handler = Handler(Looper.getMainLooper())
  private var currentReminderId: String? = null

  private val timeoutRunnable = Runnable {
    val rid = currentReminderId ?: return@Runnable
    AlarmQueueManager.declineOrIgnoreAlarm(applicationContext, rid)
  }

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    val reminderId = intent?.getStringExtra(NotificationHelper.EXTRA_REMINDER_ID)
    val record = if (reminderId != null) {
      AlarmQueueManager.getRecordById(this, reminderId)
    } else {
      AlarmQueueManager.getActiveRingingRecord(this)
    }

    if (record == null) {
      stopSelf()
      return START_NOT_STICKY
    }

    currentReminderId = record.reminderId
    val notification = NotificationHelper.buildAlarmForegroundNotification(this, record)

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      startForeground(
        NotificationHelper.ALARM_FOREGROUND_NOTIFICATION_ID,
        notification,
        ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK
      )
    } else {
      startForeground(NotificationHelper.ALARM_FOREGROUND_NOTIFICATION_ID, notification)
    }

    startSoundAndVibration()
    handler.removeCallbacks(timeoutRunnable)
    handler.postDelayed(timeoutRunnable, RING_TIMEOUT_MILLIS)

    return START_NOT_STICKY
  }

  private fun startSoundAndVibration() {
    stopSoundAndVibration()

    try {
      val alarmUri: Uri =
        RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM)
          ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION)
          ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE)

      mediaPlayer = MediaPlayer().apply {
        setAudioAttributes(
          AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_ALARM)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
            .build()
        )
        setDataSource(applicationContext, alarmUri)
        isLooping = true
        prepare()
        start()
      }
    } catch (_: Exception) {
    }

    try {
      vibrator = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
        val vm = getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as VibratorManager
        vm.defaultVibrator
      } else {
        @Suppress("DEPRECATION")
        getSystemService(Context.VIBRATOR_SERVICE) as Vibrator
      }

      val pattern = longArrayOf(0, 600, 400, 600, 800)
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        vibrator?.vibrate(VibrationEffect.createWaveform(pattern, 0))
      } else {
        @Suppress("DEPRECATION")
        vibrator?.vibrate(pattern, 0)
      }
    } catch (_: Exception) {
    }
  }

  private fun stopSoundAndVibration() {
    try {
      mediaPlayer?.let { mp ->
        if (mp.isPlaying) {
          mp.stop()
        }
        mp.release()
      }
    } catch (_: Exception) {
    } finally {
      mediaPlayer = null
    }

    try {
      vibrator?.cancel()
    } catch (_: Exception) {
    }
  }

  override fun onDestroy() {
    handler.removeCallbacks(timeoutRunnable)
    stopSoundAndVibration()
    super.onDestroy()
  }
}
