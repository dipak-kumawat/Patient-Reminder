import { NativeModules, Platform, Vibration } from 'react-native';
import { DEFAULT_VIBRATION_PATTERN } from '../constants/alarm';

interface NativeAlarmAudioModule {
  playAlarmSound: (soundId: string, loop: boolean) => Promise<void>;
  stopAlarmSound: () => Promise<void>;
}

const nativeAlarmAudio: NativeAlarmAudioModule | undefined =
  NativeModules.AlarmAudioModule;

class AlarmSoundService {
  private isPlaying = false;
  private isVibrating = false;
  private previewTimer: ReturnType<typeof setTimeout> | null = null;

  /**
   * Starts alarm audio (looping by default on Android/iOS native audio module) and optional vibration.
   */
  async startAlarm(soundId: string, vibration: boolean): Promise<void> {
    this.clearPreviewTimer();
    this.isPlaying = true;

    if (nativeAlarmAudio?.playAlarmSound) {
      try {
        await nativeAlarmAudio.playAlarmSound(soundId, true);
      } catch {
        // Fallback to vibration even if audio hardware is unavailable.
      }
    }

    if (vibration) {
      this.startVibration();
    }
  }

  /**
   * Plays a short 3-second preview of a sound option when selecting tones.
   */
  async previewSound(soundId: string): Promise<void> {
    await this.stopAlarm();
    this.isPlaying = true;

    if (nativeAlarmAudio?.playAlarmSound) {
      try {
        await nativeAlarmAudio.playAlarmSound(soundId, false);
      } catch {
        // Ignore preview error in simulator/headless environments.
      }
    }

    this.previewTimer = setTimeout(() => {
      this.stopSoundOnly().catch(() => {});
    }, 3000);
  }

  /**
   * Stops both alarm sound playback and vibration.
   */
  async stopAlarm(): Promise<void> {
    this.clearPreviewTimer();
    await this.stopSoundOnly();
    this.stopVibration();
  }

  startVibration(): void {
    if (this.isVibrating) {
      return;
    }
    this.isVibrating = true;
    // Android repeats from index 0; iOS vibrates once per call, so native pattern + interval/repeat works safely.
    if (Platform.OS === 'android') {
      Vibration.vibrate(DEFAULT_VIBRATION_PATTERN, true);
    } else {
      Vibration.vibrate(DEFAULT_VIBRATION_PATTERN, true);
    }
  }

  stopVibration(): void {
    if (!this.isVibrating) {
      return;
    }
    this.isVibrating = false;
    Vibration.cancel();
  }

  private async stopSoundOnly(): Promise<void> {
    if (!this.isPlaying) {
      return;
    }
    this.isPlaying = false;
    if (nativeAlarmAudio?.stopAlarmSound) {
      try {
        await nativeAlarmAudio.stopAlarmSound();
      } catch {
        // Ignore stop errors if player was already released.
      }
    }
  }

  private clearPreviewTimer(): void {
    if (this.previewTimer) {
      clearTimeout(this.previewTimer);
      this.previewTimer = null;
    }
  }
}

export const alarmSoundService = new AlarmSoundService();
