package com.patientreminder.alarm

import android.Manifest
import android.content.pm.PackageManager
import android.os.Build
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.ReadableArray
import com.facebook.react.bridge.ReadableMap
import com.facebook.react.modules.core.PermissionAwareActivity
import com.facebook.react.modules.core.PermissionListener
import com.patientreminder.permission.PermissionHelper
import org.json.JSONObject

class AlarmModule(private val reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext), PermissionListener {

  private var pendingPermissionPromise: Promise? = null
  private val permissionRequestCode = 9401

  init {
    AlarmEventEmitter.attach(reactContext)
    AlarmQueueManager.scheduleDailyTopUp(reactContext)
  }

  override fun getName(): String = "PatientAlarmModule"

  @ReactMethod
  fun addListener(@Suppress("UNUSED_PARAMETER") eventName: String) {
    // Required by NativeEventEmitter
  }

  @ReactMethod
  fun removeListeners(@Suppress("UNUSED_PARAMETER") count: Int) {
    // Required by NativeEventEmitter
  }

  @ReactMethod
  fun scheduleReminder(payload: ReadableMap, promise: Promise) {
    try {
      val record = ScheduledAlarmRecord(
        reminderId = payload.getString("reminderId") ?: throw IllegalArgumentException("Missing reminderId"),
        androidAlarmId = payload.getInt("androidAlarmId"),
        triggerAtMillis = payload.getDouble("triggerAtMillis").toLong(),
        reminderType = payload.getString("reminderType") ?: "ALARM",
        patientName = payload.getString("patientName") ?: "Patient",
        stageName = payload.getString("stageName") ?: "Task",
        dueDatetime = payload.getString("dueDatetime") ?: "",
        caseId = payload.getString("caseId") ?: "",
        caseCreatedAtMillis = if (payload.hasKey("caseCreatedAtMillis")) {
          payload.getDouble("caseCreatedAtMillis").toLong()
        } else {
          System.currentTimeMillis()
        },
        ringCount = if (payload.hasKey("ringCount")) payload.getInt("ringCount") else 0
      )
      val scheduled = AlarmQueueManager.scheduleReminder(reactContext, record)
      promise.resolve(scheduled)
    } catch (e: Exception) {
      promise.reject("SCHEDULE_ERROR", e.message, e)
    }
  }

  @ReactMethod
  fun cancelAlarm(androidAlarmId: Int, promise: Promise) {
    try {
      AlarmQueueManager.cancelByAndroidAlarmId(reactContext, androidAlarmId)
      promise.resolve(true)
    } catch (e: Exception) {
      promise.reject("CANCEL_ERROR", e.message, e)
    }
  }

  @ReactMethod
  fun cancelAlarms(androidAlarmIds: ReadableArray, promise: Promise) {
    try {
      for (i in 0 until androidAlarmIds.size()) {
        AlarmQueueManager.cancelByAndroidAlarmId(reactContext, androidAlarmIds.getInt(i))
      }
      promise.resolve(true)
    } catch (e: Exception) {
      promise.reject("CANCEL_BATCH_ERROR", e.message, e)
    }
  }

  @ReactMethod
  fun acknowledgeCurrentAlarm(reminderId: String, promise: Promise) {
    try {
      AlarmQueueManager.acceptAlarm(reactContext, reminderId)
      promise.resolve(true)
    } catch (e: Exception) {
      promise.reject("ACK_ERROR", e.message, e)
    }
  }

  @ReactMethod
  fun declineCurrentAlarm(reminderId: String, promise: Promise) {
    try {
      val (nextRetryAtMillis, newRingCount, markedMissed) =
        AlarmQueueManager.declineOrIgnoreAlarm(reactContext, reminderId)
      val map = Arguments.createMap().apply {
        putDouble("nextRetryAtMillis", nextRetryAtMillis.toDouble())
        putInt("newRingCount", newRingCount)
        putBoolean("markedMissed", markedMissed)
      }
      promise.resolve(map)
    } catch (e: Exception) {
      promise.reject("DECLINE_ERROR", e.message, e)
    }
  }

  @ReactMethod
  fun getPendingAlarmEvents(promise: Promise) {
    try {
      val arr = AlarmQueueManager.drainPendingEvents(reactContext)
      val result = Arguments.createArray()
      for (i in 0 until arr.length()) {
        val obj = arr.getJSONObject(i)
        result.pushMap(jsonToMap(obj))
      }
      promise.resolve(result)
    } catch (e: Exception) {
      promise.reject("EVENTS_ERROR", e.message, e)
    }
  }

  @ReactMethod
  fun getActiveRingingAlarm(promise: Promise) {
    try {
      val active = AlarmQueueManager.getActiveRingingRecord(reactContext)
      if (active == null) {
        promise.resolve(null)
        return
      }
      val map = Arguments.createMap().apply {
        putString("reminderId", active.reminderId)
        putString("caseId", active.caseId)
        putString("patientName", active.patientName)
        putString("stageName", active.stageName)
        putString("dueDatetime", active.dueDatetime)
        putInt("ringCount", active.ringCount)
        putInt("androidAlarmId", active.androidAlarmId)
      }
      promise.resolve(map)
    } catch (e: Exception) {
      promise.reject("ACTIVE_ALARM_ERROR", e.message, e)
    }
  }

  @ReactMethod
  fun getInitialNavigationTarget(promise: Promise) {
    try {
      val json = AlarmQueueManager.consumeInitialNavigationTarget(reactContext)
      if (json == null) {
        promise.resolve(null)
        return
      }
      promise.resolve(jsonToMap(json))
    } catch (e: Exception) {
      promise.reject("INITIAL_NAV_ERROR", e.message, e)
    }
  }

  @ReactMethod
  fun getPermissionStatus(promise: Promise) {
    try {
      val map = Arguments.createMap().apply {
        putBoolean("notifications", PermissionHelper.areNotificationsGranted(reactContext))
        putBoolean("exactAlarm", PermissionHelper.canScheduleExactAlarms(reactContext))
        putBoolean("fullScreenIntent", PermissionHelper.canUseFullScreenIntent(reactContext))
        putBoolean("batteryOptimizationIgnored", PermissionHelper.isBatteryOptimizationIgnored(reactContext))
        putString("manufacturer", Build.MANUFACTURER ?: "Android")
        putInt("androidVersion", Build.VERSION.SDK_INT)
      }
      promise.resolve(map)
    } catch (e: Exception) {
      promise.reject("PERMISSION_STATUS_ERROR", e.message, e)
    }
  }

  @ReactMethod
  fun requestNotificationPermission(promise: Promise) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
      val granted = PermissionHelper.areNotificationsGranted(reactContext)
      if (!granted) {
        PermissionHelper.openNotificationSettings(reactContext)
      }
      promise.resolve(granted)
      return
    }

    if (PermissionHelper.areNotificationsGranted(reactContext)) {
      promise.resolve(true)
      return
    }

    val activity = reactContext.currentActivity as? PermissionAwareActivity
    if (activity == null) {
      PermissionHelper.openNotificationSettings(reactContext)
      promise.resolve(false)
      return
    }

    pendingPermissionPromise = promise
    activity.requestPermissions(
      arrayOf(Manifest.permission.POST_NOTIFICATIONS),
      permissionRequestCode,
      this
    )
  }

  override fun onRequestPermissionsResult(
    requestCode: Int,
    permissions: Array<String>,
    grantResults: IntArray
  ): Boolean {
    if (requestCode != permissionRequestCode) {
      return false
    }
    val granted = grantResults.isNotEmpty() && grantResults[0] == PackageManager.PERMISSION_GRANTED
    pendingPermissionPromise?.resolve(granted)
    pendingPermissionPromise = null
    return true
  }

  @ReactMethod
  fun openExactAlarmSettings(promise: Promise) {
    try {
      PermissionHelper.openExactAlarmSettings(reactContext)
      promise.resolve(null)
    } catch (e: Exception) {
      promise.reject("SETTINGS_ERROR", e.message, e)
    }
  }

  @ReactMethod
  fun openFullScreenIntentSettings(promise: Promise) {
    try {
      PermissionHelper.openFullScreenIntentSettings(reactContext)
      promise.resolve(null)
    } catch (e: Exception) {
      promise.reject("SETTINGS_ERROR", e.message, e)
    }
  }

  @ReactMethod
  fun openBatteryOptimizationSettings(promise: Promise) {
    try {
      PermissionHelper.openBatteryOptimizationSettings(reactContext)
      promise.resolve(null)
    } catch (e: Exception) {
      promise.reject("SETTINGS_ERROR", e.message, e)
    }
  }

  @ReactMethod
  fun openNotificationSettings(promise: Promise) {
    try {
      PermissionHelper.openNotificationSettings(reactContext)
      promise.resolve(null)
    } catch (e: Exception) {
      promise.reject("SETTINGS_ERROR", e.message, e)
    }
  }

  @ReactMethod
  fun openAppDetailsSettings(promise: Promise) {
    try {
      PermissionHelper.openAppDetailsSettings(reactContext)
      promise.resolve(null)
    } catch (e: Exception) {
      promise.reject("SETTINGS_ERROR", e.message, e)
    }
  }

  private fun jsonToMap(obj: JSONObject) = Arguments.createMap().apply {
    val keys = obj.keys()
    while (keys.hasNext()) {
      val key = keys.next()
      when (val value = obj.opt(key)) {
        is String -> putString(key, value)
        is Int -> putInt(key, value)
        is Long -> putDouble(key, value.toDouble())
        is Double -> putDouble(key, value)
        is Boolean -> putBoolean(key, value)
      }
    }
  }
}
