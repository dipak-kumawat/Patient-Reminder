package com.patientreminder.alarm

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import com.patientreminder.MainActivity
import com.patientreminder.notification.NotificationHelper
import org.json.JSONArray
import org.json.JSONObject

data class ScheduledAlarmRecord(
  val reminderId: String,
  val androidAlarmId: Int,
  val triggerAtMillis: Long,
  val reminderType: String, // "ALARM" | "NOTIFICATION"
  val patientName: String,
  val stageName: String,
  val dueDatetime: String,
  val caseId: String,
  val caseCreatedAtMillis: Long,
  val ringCount: Int
) {
  fun toJson(): JSONObject = JSONObject().apply {
    put("reminderId", reminderId)
    put("androidAlarmId", androidAlarmId)
    put("triggerAtMillis", triggerAtMillis)
    put("reminderType", reminderType)
    put("patientName", patientName)
    put("stageName", stageName)
    put("dueDatetime", dueDatetime)
    put("caseId", caseId)
    put("caseCreatedAtMillis", caseCreatedAtMillis)
    put("ringCount", ringCount)
  }

  companion object {
    fun fromJson(obj: JSONObject): ScheduledAlarmRecord = ScheduledAlarmRecord(
      reminderId = obj.getString("reminderId"),
      androidAlarmId = obj.getInt("androidAlarmId"),
      triggerAtMillis = obj.getLong("triggerAtMillis"),
      reminderType = obj.getString("reminderType"),
      patientName = obj.getString("patientName"),
      stageName = obj.getString("stageName"),
      dueDatetime = obj.getString("dueDatetime"),
      caseId = obj.getString("caseId"),
      caseCreatedAtMillis = obj.optLong("caseCreatedAtMillis", 0L),
      ringCount = obj.optInt("ringCount", 0)
    )
  }
}

object AlarmQueueManager {

  private const val PREFS_NAME = "patient_reminder_alarm_store"
  private const val KEY_RECORDS = "scheduled_records"
  private const val KEY_QUEUE = "alarm_queue"
  private const val KEY_ACTIVE_ID = "active_ringing_id"
  private const val KEY_PENDING_EVENTS = "pending_events"
  private const val KEY_INITIAL_NAV = "initial_nav_target"

  const val MAX_RERINGS = 5
  const val RETRY_DELAY_MILLIS = 5 * 60 * 1000L
  private const val SEVEN_DAYS_MILLIS = 7L * 24L * 60L * 60L * 1000L
  private const val MISSED_GRACE_MILLIS = 30L * 60L * 1000L
  private const val DAILY_TOPUP_REQUEST_CODE = 990001
  private const val ONE_DAY_MILLIS = 24L * 60L * 60L * 1000L

  private val lock = Any()

  private fun prefs(context: Context) =
    context.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

  private fun loadRecordsMap(context: Context): MutableMap<String, ScheduledAlarmRecord> {
    val raw = prefs(context).getString(KEY_RECORDS, "{}") ?: "{}"
    val map = mutableMapOf<String, ScheduledAlarmRecord>()
    try {
      val json = JSONObject(raw)
      val keys = json.keys()
      while (keys.hasNext()) {
        val key = keys.next()
        map[key] = ScheduledAlarmRecord.fromJson(json.getJSONObject(key))
      }
    } catch (_: Exception) {
    }
    return map
  }

  private fun saveRecordsMap(
    context: Context,
    map: Map<String, ScheduledAlarmRecord>
  ) {
    val json = JSONObject()
    map.forEach { (k, v) -> json.put(k, v.toJson()) }
    prefs(context).edit().putString(KEY_RECORDS, json.toString()).apply()
  }

  private fun loadQueue(context: Context): MutableList<String> {
    val raw = prefs(context).getString(KEY_QUEUE, "[]") ?: "[]"
    val list = mutableListOf<String>()
    try {
      val arr = JSONArray(raw)
      for (i in 0 until arr.length()) {
        list.add(arr.getString(i))
      }
    } catch (_: Exception) {
    }
    return list
  }

  private fun saveQueue(context: Context, queue: List<String>) {
    val arr = JSONArray()
    queue.forEach { arr.put(it) }
    prefs(context).edit().putString(KEY_QUEUE, arr.toString()).apply()
  }

  fun getActiveRingingId(context: Context): String? = synchronized(lock) {
    prefs(context).getString(KEY_ACTIVE_ID, null)
  }

  fun getRecordById(context: Context, reminderId: String): ScheduledAlarmRecord? =
    synchronized(lock) {
      loadRecordsMap(context)[reminderId]
    }

  fun getActiveRingingRecord(context: Context): ScheduledAlarmRecord? = synchronized(lock) {
    val activeId = prefs(context).getString(KEY_ACTIVE_ID, null) ?: return null
    loadRecordsMap(context)[activeId]
  }

  fun appendEvent(
    context: Context,
    eventType: String,
    reminderId: String,
    caseId: String? = null,
    ringCount: Int? = null,
    nextRetryAtMillis: Long? = null
  ) {
    synchronized(lock) {
      val raw = prefs(context).getString(KEY_PENDING_EVENTS, "[]") ?: "[]"
      val arr = try {
        JSONArray(raw)
      } catch (_: Exception) {
        JSONArray()
      }
      val event = JSONObject().apply {
        put("eventType", eventType)
        put("reminderId", reminderId)
        if (caseId != null) put("caseId", caseId)
        if (ringCount != null) put("ringCount", ringCount)
        if (nextRetryAtMillis != null) put("nextRetryAtMillis", nextRetryAtMillis)
        put("timestampMillis", System.currentTimeMillis())
      }
      arr.put(event)
      prefs(context).edit().putString(KEY_PENDING_EVENTS, arr.toString()).apply()
      AlarmEventEmitter.emit(event)
    }
  }

  fun drainPendingEvents(context: Context): JSONArray = synchronized(lock) {
    val raw = prefs(context).getString(KEY_PENDING_EVENTS, "[]") ?: "[]"
    prefs(context).edit().putString(KEY_PENDING_EVENTS, "[]").apply()
    try {
      JSONArray(raw)
    } catch (_: Exception) {
      JSONArray()
    }
  }

  fun setInitialNavigationTarget(
    context: Context,
    screen: String,
    reminderId: String? = null,
    caseId: String? = null
  ) {
    synchronized(lock) {
      val json = JSONObject().apply {
        put("screen", screen)
        if (reminderId != null) put("reminderId", reminderId)
        if (caseId != null) put("caseId", caseId)
      }
      prefs(context).edit().putString(KEY_INITIAL_NAV, json.toString()).apply()
    }
  }

  fun consumeInitialNavigationTarget(context: Context): JSONObject? = synchronized(lock) {
    val raw = prefs(context).getString(KEY_INITIAL_NAV, null) ?: return null
    prefs(context).edit().remove(KEY_INITIAL_NAV).apply()
    try {
      JSONObject(raw)
    } catch (_: Exception) {
      null
    }
  }

  fun scheduleReminder(context: Context, record: ScheduledAlarmRecord): Boolean {
    synchronized(lock) {
      val map = loadRecordsMap(context)
      map[record.reminderId] = record
      saveRecordsMap(context, map)
      return scheduleSystemAlarm(context, record)
    }
  }

  private fun buildTriggerPendingIntent(
    context: Context,
    androidAlarmId: Int,
    reminderId: String?
  ): PendingIntent {
    val intent = Intent(context, AlarmReceiver::class.java).apply {
      action = AlarmReceiver.ACTION_TRIGGER_REMINDER
      if (reminderId != null) {
        putExtra(NotificationHelper.EXTRA_REMINDER_ID, reminderId)
      }
      putExtra(NotificationHelper.EXTRA_ANDROID_ALARM_ID, androidAlarmId)
    }
    return PendingIntent.getBroadcast(
      context,
      androidAlarmId,
      intent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )
  }

  private fun scheduleSystemAlarm(
    context: Context,
    record: ScheduledAlarmRecord
  ): Boolean {
    val alarmManager =
      context.getSystemService(Context.ALARM_SERVICE) as? AlarmManager ?: return false
    val triggerIntent =
      buildTriggerPendingIntent(context, record.androidAlarmId, record.reminderId)

    return try {
      if (record.reminderType == "ALARM") {
        val showIntent = Intent(context, MainActivity::class.java).apply {
          flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP
          putExtra(NotificationHelper.EXTRA_NAV_TARGET, "AlarmScreen")
          putExtra(NotificationHelper.EXTRA_REMINDER_ID, record.reminderId)
        }
        val showPendingIntent = PendingIntent.getActivity(
          context,
          record.androidAlarmId + 500000,
          showIntent,
          PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        val info = AlarmManager.AlarmClockInfo(record.triggerAtMillis, showPendingIntent)
        alarmManager.setAlarmClock(info, triggerIntent)
      } else {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
          alarmManager.setExactAndAllowWhileIdle(
            AlarmManager.RTC_WAKEUP,
            record.triggerAtMillis,
            triggerIntent
          )
        } else {
          alarmManager.setExact(
            AlarmManager.RTC_WAKEUP,
            record.triggerAtMillis,
            triggerIntent
          )
        }
      }
      true
    } catch (_: SecurityException) {
      // Fallback when exact alarm permission is denied on Android 12+
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
        alarmManager.setAndAllowWhileIdle(
          AlarmManager.RTC_WAKEUP,
          record.triggerAtMillis,
          triggerIntent
        )
      } else {
        alarmManager.set(
          AlarmManager.RTC_WAKEUP,
          record.triggerAtMillis,
          triggerIntent
        )
      }
      true
    }
  }

  fun cancelByAndroidAlarmId(context: Context, androidAlarmId: Int) {
    synchronized(lock) {
      val alarmManager =
        context.getSystemService(Context.ALARM_SERVICE) as? AlarmManager
      val pendingIntent = buildTriggerPendingIntent(context, androidAlarmId, null)
      alarmManager?.cancel(pendingIntent)
      pendingIntent.cancel()

      val map = loadRecordsMap(context)
      val matchingIds = map.values
        .filter { it.androidAlarmId == androidAlarmId }
        .map { it.reminderId }

      val activeId = prefs(context).getString(KEY_ACTIVE_ID, null)
      val queue = loadQueue(context)

      matchingIds.forEach { rid ->
        map.remove(rid)
        queue.removeAll { it == rid }
        if (activeId == rid) {
          prefs(context).edit().remove(KEY_ACTIVE_ID).apply()
          stopAlarmService(context)
        }
      }
      saveRecordsMap(context, map)
      saveQueue(context, queue)
    }
  }

  fun handleTrigger(context: Context, reminderId: String) {
    var alarmToStart: ScheduledAlarmRecord? = null

    synchronized(lock) {
      val map = loadRecordsMap(context)
      val record = map[reminderId] ?: return

      if (record.reminderType == "NOTIFICATION") {
        NotificationHelper.showSilentTaskNotification(context, record)
        map.remove(reminderId)
        saveRecordsMap(context, map)
        appendEvent(
          context,
          eventType = "NOTIFICATION_DELIVERED",
          reminderId = record.reminderId,
          caseId = record.caseId
        )
        return
      }

      // ALARM path: enforce single alarm queue
      val queue = loadQueue(context)
      if (!queue.contains(reminderId)) {
        queue.add(reminderId)
        // Sort waiting items by caseCreatedAtMillis so earlier-created cases ring first
        val activeId = prefs(context).getString(KEY_ACTIVE_ID, null)
        val sorted = queue.sortedWith(compareBy<String> { id ->
          if (id == activeId) Long.MIN_VALUE else (map[id]?.caseCreatedAtMillis ?: Long.MAX_VALUE)
        })
        saveQueue(context, sorted)
      }

      val currentActive = prefs(context).getString(KEY_ACTIVE_ID, null)
      if (currentActive == null || currentActive == reminderId) {
        prefs(context).edit().putString(KEY_ACTIVE_ID, reminderId).apply()
        alarmToStart = record
      }
    }

    if (alarmToStart != null) {
      startAlarmService(context, alarmToStart!!)
      appendEvent(
        context,
        eventType = "ALARM_RINGING",
        reminderId = alarmToStart!!.reminderId,
        caseId = alarmToStart!!.caseId,
        ringCount = alarmToStart!!.ringCount
      )
    }
  }

  fun acceptAlarm(context: Context, reminderId: String): String? {
    var nextAlarmToRing: ScheduledAlarmRecord? = null
    var acceptedCaseId: String? = null

    synchronized(lock) {
      val map = loadRecordsMap(context)
      val record = map[reminderId]
      acceptedCaseId = record?.caseId

      stopAlarmService(context)
      NotificationHelper.cancelAlarmNotification(context)

      if (record != null) {
        val alarmManager =
          context.getSystemService(Context.ALARM_SERVICE) as? AlarmManager
        val pi = buildTriggerPendingIntent(context, record.androidAlarmId, reminderId)
        alarmManager?.cancel(pi)
        pi.cancel()
      }

      map.remove(reminderId)
      saveRecordsMap(context, map)

      val queue = loadQueue(context)
      queue.removeAll { it == reminderId }
      saveQueue(context, queue)

      prefs(context).edit().remove(KEY_ACTIVE_ID).apply()

      appendEvent(
        context,
        eventType = "ALARM_ACCEPTED",
        reminderId = reminderId,
        caseId = acceptedCaseId,
        ringCount = record?.ringCount
      )

      nextAlarmToRing = pickNextDueAlarmLocked(context, map, queue)
    }

    if (nextAlarmToRing != null) {
      startAlarmService(context, nextAlarmToRing!!)
      appendEvent(
        context,
        eventType = "ALARM_RINGING",
        reminderId = nextAlarmToRing!!.reminderId,
        caseId = nextAlarmToRing!!.caseId,
        ringCount = nextAlarmToRing!!.ringCount
      )
    }

    return acceptedCaseId
  }

  fun declineOrIgnoreAlarm(
    context: Context,
    reminderId: String
  ): Triple<Long, Int, Boolean> {
    var nextAlarmToRing: ScheduledAlarmRecord? = null
    var result = Triple(0L, 0, false)

    synchronized(lock) {
      stopAlarmService(context)
      NotificationHelper.cancelAlarmNotification(context)

      val map = loadRecordsMap(context)
      val record = map[reminderId]
      val queue = loadQueue(context)
      queue.removeAll { it == reminderId }
      prefs(context).edit().remove(KEY_ACTIVE_ID).apply()

      if (record != null) {
        val newRingCount = record.ringCount + 1
        if (newRingCount > MAX_RERINGS) {
          // Exhausted all 5 re-rings -> mark Missed
          map.remove(reminderId)
          saveRecordsMap(context, map)
          saveQueue(context, queue)
          appendEvent(
            context,
            eventType = "ALARM_MISSED",
            reminderId = reminderId,
            caseId = record.caseId,
            ringCount = record.ringCount
          )
          result = Triple(0L, record.ringCount, true)
        } else {
          // Move to back of queue and schedule 5 minutes later
          val nextRetryAt = System.currentTimeMillis() + RETRY_DELAY_MILLIS
          val updated = record.copy(
            triggerAtMillis = nextRetryAt,
            ringCount = newRingCount
          )
          map[reminderId] = updated
          saveRecordsMap(context, map)
          queue.add(reminderId)
          saveQueue(context, queue)

          scheduleSystemAlarm(context, updated)
          appendEvent(
            context,
            eventType = "ALARM_DECLINED",
            reminderId = reminderId,
            caseId = record.caseId,
            ringCount = newRingCount,
            nextRetryAtMillis = nextRetryAt
          )
          result = Triple(nextRetryAt, newRingCount, false)
        }
      } else {
        saveQueue(context, queue)
      }

      nextAlarmToRing = pickNextDueAlarmLocked(context, map, queue)
    }

    if (nextAlarmToRing != null) {
      startAlarmService(context, nextAlarmToRing!!)
      appendEvent(
        context,
        eventType = "ALARM_RINGING",
        reminderId = nextAlarmToRing!!.reminderId,
        caseId = nextAlarmToRing!!.caseId,
        ringCount = nextAlarmToRing!!.ringCount
      )
    }

    return result
  }

  private fun pickNextDueAlarmLocked(
    context: Context,
    map: MutableMap<String, ScheduledAlarmRecord>,
    queue: MutableList<String>
  ): ScheduledAlarmRecord? {
    val now = System.currentTimeMillis()
    val nextId = queue.firstOrNull { id ->
      val rec = map[id]
      rec != null && rec.triggerAtMillis <= now
    } ?: return null

    prefs(context).edit().putString(KEY_ACTIVE_ID, nextId).apply()
    return map[nextId]
  }

  fun rescheduleAllOnBootOrTimeChange(context: Context) {
    synchronized(lock) {
      val now = System.currentTimeMillis()
      val sevenDayLimit = now + SEVEN_DAYS_MILLIS
      val map = loadRecordsMap(context)
      val queue = loadQueue(context)
      val keysToRemove = mutableListOf<String>()

      prefs(context).edit().remove(KEY_ACTIVE_ID).apply()

      map.values.forEach { rec ->
        when {
          rec.triggerAtMillis in now..sevenDayLimit -> {
            scheduleSystemAlarm(context, rec)
          }
          rec.triggerAtMillis < now && (now - rec.triggerAtMillis) <= MISSED_GRACE_MILLIS -> {
            if (rec.reminderType == "NOTIFICATION") {
              NotificationHelper.showSilentTaskNotification(context, rec)
              keysToRemove.add(rec.reminderId)
              appendEvent(context, "NOTIFICATION_DELIVERED", rec.reminderId, rec.caseId)
            } else {
              if (!queue.contains(rec.reminderId)) {
                queue.add(rec.reminderId)
              }
            }
          }
          rec.triggerAtMillis < now -> {
            keysToRemove.add(rec.reminderId)
            queue.removeAll { it == rec.reminderId }
            appendEvent(context, "ALARM_MISSED", rec.reminderId, rec.caseId, rec.ringCount)
          }
        }
      }

      keysToRemove.forEach { map.remove(it) }
      saveRecordsMap(context, map)
      saveQueue(context, queue)

      val next = pickNextDueAlarmLocked(context, map, queue)
      if (next != null) {
        startAlarmService(context, next)
        appendEvent(context, "ALARM_RINGING", next.reminderId, next.caseId, next.ringCount)
      }
      appendEvent(context, "RESCHEDULE_NEEDED", "system")
    }
    scheduleDailyTopUp(context)
  }

  fun scheduleDailyTopUp(context: Context) {
    val alarmManager =
      context.getSystemService(Context.ALARM_SERVICE) as? AlarmManager ?: return
    val intent = Intent(context, AlarmReceiver::class.java).apply {
      action = AlarmReceiver.ACTION_DAILY_ROLLING_SYNC
    }
    val pendingIntent = PendingIntent.getBroadcast(
      context,
      DAILY_TOPUP_REQUEST_CODE,
      intent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )
    val nextRun = System.currentTimeMillis() + ONE_DAY_MILLIS
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
      alarmManager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, nextRun, pendingIntent)
    } else {
      alarmManager.set(AlarmManager.RTC_WAKEUP, nextRun, pendingIntent)
    }
  }

  private fun startAlarmService(context: Context, record: ScheduledAlarmRecord) {
    val intent = Intent(context, AlarmService::class.java).apply {
      action = AlarmService.ACTION_START_RINGING
      putExtra(NotificationHelper.EXTRA_REMINDER_ID, record.reminderId)
    }
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      context.startForegroundService(intent)
    } else {
      context.startService(intent)
    }
  }

  private fun stopAlarmService(context: Context) {
    val intent = Intent(context, AlarmService::class.java)
    context.stopService(intent)
  }
}
