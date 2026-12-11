package com.aivideo.alarm

import android.content.Intent
import com.facebook.react.HeadlessJsTaskService
import com.facebook.react.bridge.Arguments
import com.facebook.react.jstasks.HeadlessJsTaskConfig

class AlarmRescheduleService : HeadlessJsTaskService() {
  override fun getTaskConfig(intent: Intent?): HeadlessJsTaskConfig? {
    val extras = intent?.extras
    return HeadlessJsTaskConfig(
      "AlarmRescheduleTask",
      if (extras != null) Arguments.fromBundle(extras) else Arguments.createMap(),
      15_000L,
      true
    )
  }
}
