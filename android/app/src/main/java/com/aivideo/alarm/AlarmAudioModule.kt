package com.aivideo.alarm

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.media.MediaPlayer
import android.media.RingtoneManager
import android.net.Uri
import android.os.Build
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod

class AlarmAudioModule(private val reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext) {

  private var mediaPlayer: MediaPlayer? = null
  private var audioFocusRequest: AudioFocusRequest? = null

  override fun getName(): String = "AlarmAudioModule"

  @ReactMethod
  fun playAlarmSound(soundId: String, loop: Boolean, promise: Promise) {
    try {
      stopInternal()
      requestAlarmAudioFocus()

      val uri = resolveSoundUri(soundId)
      val player = MediaPlayer().apply {
        setAudioAttributes(
          AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_ALARM)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
            .build()
        )
        setDataSource(reactContext, uri)
        isLooping = loop
        prepare()
        start()
      }

      if (!loop) {
        player.setOnCompletionListener {
          stopInternal()
        }
      }

      mediaPlayer = player
      promise.resolve(null)
    } catch (e: Exception) {
      stopInternal()
      promise.reject("ALARM_AUDIO_ERROR", e.message, e)
    }
  }

  @ReactMethod
  fun stopAlarmSound(promise: Promise) {
    try {
      stopInternal()
      promise.resolve(null)
    } catch (e: Exception) {
      promise.reject("ALARM_AUDIO_STOP_ERROR", e.message, e)
    }
  }

  override fun invalidate() {
    stopInternal()
    super.invalidate()
  }

  private fun resolveSoundUri(soundId: String): Uri {
    val sanitized = soundId.lowercase().replace(Regex("[^a-z0-9_]"), "")
    if (sanitized.isNotEmpty() && sanitized != "default") {
      val rawResId = reactContext.resources.getIdentifier(
        sanitized,
        "raw",
        reactContext.packageName
      )
      if (rawResId != 0) {
        return Uri.parse("android.resource://${reactContext.packageName}/$rawResId")
      }
    }

    val ringtoneType = when (sanitized) {
      "chime", "gentle" -> RingtoneManager.TYPE_NOTIFICATION
      "bell" -> RingtoneManager.TYPE_RINGTONE
      else -> RingtoneManager.TYPE_ALARM
    }

    return RingtoneManager.getDefaultUri(ringtoneType)
      ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM)
      ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION)
      ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE)
  }

  private fun requestAlarmAudioFocus() {
    val audioManager =
      reactContext.getSystemService(Context.AUDIO_SERVICE) as? AudioManager ?: return

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      val attributes = AudioAttributes.Builder()
        .setUsage(AudioAttributes.USAGE_ALARM)
        .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
        .build()

      val request = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT)
        .setAudioAttributes(attributes)
        .build()

      audioFocusRequest = request
      audioManager.requestAudioFocus(request)
    } else {
      @Suppress("DEPRECATION")
      audioManager.requestAudioFocus(
        null,
        AudioManager.STREAM_ALARM,
        AudioManager.AUDIOFOCUS_GAIN_TRANSIENT
      )
    }
  }

  private fun abandonAlarmAudioFocus() {
    val audioManager =
      reactContext.getSystemService(Context.AUDIO_SERVICE) as? AudioManager ?: return

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      audioFocusRequest?.let { audioManager.abandonAudioFocusRequest(it) }
      audioFocusRequest = null
    } else {
      @Suppress("DEPRECATION")
      audioManager.abandonAudioFocus(null)
    }
  }

  private fun stopInternal() {
    mediaPlayer?.let { player ->
      try {
        if (player.isPlaying) {
          player.stop()
        }
      } catch (_: Exception) {
      }
      try {
        player.reset()
        player.release()
      } catch (_: Exception) {
      }
    }
    mediaPlayer = null
    abandonAlarmAudioFocus()
  }
}
