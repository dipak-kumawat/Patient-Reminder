package com.patientreminder.alarm

import android.content.Intent
import android.os.Bundle
import com.facebook.react.HeadlessJsTaskService
import com.facebook.react.bridge.Arguments
import com.facebook.react.jstasks.HeadlessJsTaskConfig

class RollingSyncService : HeadlessJsTaskService() {
  override fun getTaskConfig(intent: Intent?): HeadlessJsTaskConfig {
    val extras = intent?.extras ?: Bundle()
    return HeadlessJsTaskConfig(
      "PatientReminderRollingSync",
      Arguments.fromBundle(extras),
      30_000L,
      true
    )
  }
}
