package com.patientreminder.alarm

import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.WritableMap
import com.facebook.react.modules.core.DeviceEventManagerModule
import org.json.JSONObject
import java.lang.ref.WeakReference

object AlarmEventEmitter {
  private var reactContextRef: WeakReference<ReactApplicationContext>? = null

  fun attach(context: ReactApplicationContext) {
    reactContextRef = WeakReference(context)
  }

  fun emit(json: JSONObject) {
    val ctx = reactContextRef?.get() ?: return
    if (!ctx.hasActiveReactInstance()) {
      return
    }
    try {
      val map = jsonToWritableMap(json)
      ctx
        .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
        .emit("PatientAlarmEvent", map)
    } catch (_: Exception) {
    }
  }

  fun emitNavigation(screen: String, reminderId: String?, caseId: String?) {
    val ctx = reactContextRef?.get() ?: return
    if (!ctx.hasActiveReactInstance()) {
      return
    }
    try {
      val map = Arguments.createMap().apply {
        putString("screen", screen)
        if (reminderId != null) putString("reminderId", reminderId)
        if (caseId != null) putString("caseId", caseId)
      }
      ctx
        .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
        .emit("PatientAlarmNavigation", map)
    } catch (_: Exception) {
    }
  }

  private fun jsonToWritableMap(json: JSONObject): WritableMap {
    val map = Arguments.createMap()
    val keys = json.keys()
    while (keys.hasNext()) {
      val key = keys.next()
      when (val value = json.opt(key)) {
        is String -> map.putString(key, value)
        is Int -> map.putInt(key, value)
        is Long -> map.putDouble(key, value.toDouble())
        is Double -> map.putDouble(key, value)
        is Boolean -> map.putBoolean(key, value)
      }
    }
    return map
  }
}
