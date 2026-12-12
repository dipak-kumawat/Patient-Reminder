import {
  getNativeAlarmModule,
  NativePermissionStatus,
} from './nativeAlarmBridge';

const FALLBACK_STATUS: NativePermissionStatus = {
  notifications: false,
  exactAlarm: false,
  fullScreenIntent: false,
  batteryOptimizationIgnored: false,
  manufacturer: 'Android',
  androidVersion: 33,
};

export const PermissionService = {
  async getStatus(): Promise<NativePermissionStatus> {
    const mod = getNativeAlarmModule();
    if (!mod) {
      return FALLBACK_STATUS;
    }
    try {
      return await mod.getPermissionStatus();
    } catch {
      return FALLBACK_STATUS;
    }
  },

  async requestNotifications(): Promise<boolean> {
    const mod = getNativeAlarmModule();
    if (!mod) {
      return false;
    }
    return mod.requestNotificationPermission();
  },

  async openExactAlarmSettings(): Promise<void> {
    const mod = getNativeAlarmModule();
    if (mod) {
      await mod.openExactAlarmSettings();
    }
  },

  async openFullScreenIntentSettings(): Promise<void> {
    const mod = getNativeAlarmModule();
    if (mod) {
      await mod.openFullScreenIntentSettings();
    }
  },

  async openBatteryOptimizationSettings(): Promise<void> {
    const mod = getNativeAlarmModule();
    if (mod) {
      await mod.openBatteryOptimizationSettings();
    }
  },

  async openNotificationSettings(): Promise<void> {
    const mod = getNativeAlarmModule();
    if (mod) {
      await mod.openNotificationSettings();
    }
  },

  async openAppDetailsSettings(): Promise<void> {
    const mod = getNativeAlarmModule();
    if (mod) {
      await mod.openAppDetailsSettings();
    }
  },

  isAllCriticalGranted(status: NativePermissionStatus): boolean {
    return (
      status.notifications &&
      status.exactAlarm &&
      status.fullScreenIntent &&
      status.batteryOptimizationIgnored
    );
  },

  getManufacturerGuidance(manufacturer: string): string | null {
    const m = manufacturer.toLowerCase();
    if (m.includes('xiaomi') || m.includes('redmi') || m.includes('poco')) {
      return 'Xiaomi / MIUI / HyperOS: Enable Autostart and set Battery Saver to "No restrictions" in App Info so alarms ring reliably.';
    }
    if (m.includes('oppo') || m.includes('realme') || m.includes('oneplus')) {
      return 'Oppo / Realme / OnePlus: Enable "Allow background activity" and "Auto launch" in App Battery Management.';
    }
    if (m.includes('vivo') || m.includes('iqoo')) {
      return 'Vivo / iQOO: Enable "High background power consumption" and Autostart in iManager / Battery settings.';
    }
    if (m.includes('samsung')) {
      return 'Samsung One UI: Set Battery to "Unrestricted" and verify the app is not in Sleeping or Deep Sleeping apps.';
    }
    return null;
  },
};
