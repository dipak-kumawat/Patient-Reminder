import { AlarmContextValue, useAlarmContext } from '../context/AlarmContext';

/**
 * Reusable alarm management hook.
 * Exposes alarm state, CRUD operations, scheduling/snooze controls, and next-alarm lookup
 * while keeping business logic decoupled from UI screens.
 */
export function useAlarmManager(): AlarmContextValue {
  return useAlarmContext();
}
