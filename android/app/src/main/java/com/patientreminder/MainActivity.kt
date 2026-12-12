package com.patientreminder

import android.content.Intent
import android.os.Build
import android.os.Bundle
import android.view.WindowManager
import com.facebook.react.ReactActivity
import com.facebook.react.ReactActivityDelegate
import com.facebook.react.defaults.DefaultReactActivityDelegate
import com.patientreminder.alarm.AlarmEventEmitter
import com.patientreminder.alarm.AlarmQueueManager
import com.patientreminder.notification.NotificationHelper

class MainActivity : ReactActivity() {

  override fun onCreate(savedInstanceState: Bundle?) {
    // Pass null to avoid fragment restoration crashes with react-native-screens
    super.onCreate(null)
    configureLockScreenWindow()
    NotificationHelper.ensureChannels(this)
    handleAlarmIntent(intent)
  }

  override fun onNewIntent(intent: Intent) {
    super.onNewIntent(intent)
    setIntent(intent)
    handleAlarmIntent(intent)
  }

  private fun configureLockScreenWindow() {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
      setShowWhenLocked(true)
      setTurnScreenOn(true)
    } else {
      @Suppress("DEPRECATION")
      window.addFlags(
        WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or
          WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON or
          WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON
      )
    }
  }

  private fun handleAlarmIntent(intent: Intent?) {
    val target = intent?.getStringExtra(NotificationHelper.EXTRA_NAV_TARGET) ?: return
    val reminderId = intent.getStringExtra(NotificationHelper.EXTRA_REMINDER_ID)
    val caseId = intent.getStringExtra(NotificationHelper.EXTRA_CASE_ID)

    AlarmQueueManager.setInitialNavigationTarget(
      this,
      screen = target,
      reminderId = reminderId,
      caseId = caseId
    )
    AlarmEventEmitter.emitNavigation(target, reminderId, caseId)
  }

  override fun getMainComponentName(): String = "PatientReminder"

  override fun createReactActivityDelegate(): ReactActivityDelegate =
      DefaultReactActivityDelegate(this, mainComponentName)
}
