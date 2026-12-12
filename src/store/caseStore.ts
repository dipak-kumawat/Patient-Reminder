import { create } from 'zustand';
import {
  caseRepository,
  CreateCaseInput,
} from '../database/repositories/caseRepository';
import { SchedulingService } from '../services/SchedulingService';
import {
  CaseRecord,
  DashboardStats,
  TodayTaskItem,
} from '../types/case';

const EMPTY_STATS: DashboardStats = {
  totalPatients: 0,
  activeCases: 0,
  pendingStages: 0,
  completedStagesToday: 0,
  missedStages: 0,
};

interface CaseState {
  cases: CaseRecord[];
  activeCase: CaseRecord | null;
  stats: DashboardStats;
  todayTasks: TodayTaskItem[];
  loading: boolean;
  error: string | null;
  fetchCases: () => Promise<void>;
  fetchCaseById: (caseId: string) => Promise<CaseRecord | null>;
  fetchDashboardData: () => Promise<void>;
  createCase: (input: CreateCaseInput) => Promise<{
    caseRecord: CaseRecord;
    schedulingErrors: string[];
  }>;
  updateCaseStageTime: (
    caseStageId: string,
    newDueDatetime: string,
  ) => Promise<{ caseId: string; schedulingErrors: string[] }>;
  deleteCase: (caseId: string) => Promise<void>;
  completeCheckbox: (caseCheckboxId: string) => Promise<void>;
  completeStage: (caseStageId: string) => Promise<void>;
  completeCase: (caseId: string) => Promise<void>;
  clearError: () => void;
}

export const useCaseStore = create<CaseState>((set, get) => ({
  cases: [],
  activeCase: null,
  stats: EMPTY_STATS,
  todayTasks: [],
  loading: false,
  error: null,

  fetchCases: async () => {
    set({ loading: true, error: null });
    try {
      const cases = await caseRepository.getAllCases();
      set({ cases, loading: false });
    } catch (err) {
      set({
        loading: false,
        error: err instanceof Error ? err.message : 'Failed to load cases.',
      });
    }
  },

  fetchCaseById: async (caseId: string) => {
    set({ loading: true, error: null });
    try {
      const record = await caseRepository.getCaseById(caseId);
      set({ activeCase: record, loading: false });
      return record;
    } catch (err) {
      set({
        loading: false,
        error: err instanceof Error ? err.message : 'Failed to load case details.',
      });
      return null;
    }
  },

  fetchDashboardData: async () => {
    set({ loading: true, error: null });
    try {
      const [stats, todayTasks] = await Promise.all([
        caseRepository.getDashboardStats(),
        caseRepository.getTodayTasks(),
      ]);
      set({ stats, todayTasks, loading: false });
    } catch (err) {
      set({
        loading: false,
        error:
          err instanceof Error
            ? err.message
            : 'Failed to load dashboard data.',
      });
    }
  },

  createCase: async (input: CreateCaseInput) => {
    set({ error: null });
    const { caseRecord } = await caseRepository.createCaseFromSnapshot(input);
    const syncResult = await SchedulingService.reconcileSevenDaySchedule();
    await get().fetchDashboardData();
    return {
      caseRecord,
      schedulingErrors: syncResult.errors,
    };
  },

  updateCaseStageTime: async (caseStageId: string, newDueDatetime: string) => {
    set({ error: null });
    const { caseId, cancelledAlarmIds } =
      await caseRepository.updateStageDueTime(caseStageId, newDueDatetime);
    if (cancelledAlarmIds.length > 0) {
      await SchedulingService.cancelAlarms(cancelledAlarmIds);
    }
    const syncResult = await SchedulingService.reconcileSevenDaySchedule();
    await get().fetchCaseById(caseId);
    await get().fetchDashboardData();
    return {
      caseId,
      schedulingErrors: syncResult.errors,
    };
  },

  deleteCase: async (caseId: string) => {
    set({ error: null });
    const alarmIdsToCancel = await caseRepository.deleteCase(caseId);
    if (alarmIdsToCancel.length > 0) {
      await SchedulingService.cancelAlarms(alarmIdsToCancel);
    }
    if (get().activeCase?.id === caseId) {
      set({ activeCase: null });
    }
    await get().fetchCases();
    await get().fetchDashboardData();
  },

  completeCheckbox: async (caseCheckboxId: string) => {
    set({ error: null });
    const result = await caseRepository.toggleCheckbox(caseCheckboxId);
    if (result.cancelledAlarmIds.length > 0) {
      await SchedulingService.cancelAlarms(result.cancelledAlarmIds);
    }
    await get().fetchCaseById(result.caseId);
    await get().fetchDashboardData();
  },

  completeStage: async (caseStageId: string) => {
    set({ error: null });
    const result = await caseRepository.completeStageWithoutCheckboxes(
      caseStageId,
    );
    if (result.cancelledAlarmIds.length > 0) {
      await SchedulingService.cancelAlarms(result.cancelledAlarmIds);
    }
    await get().fetchCaseById(result.caseId);
    await get().fetchDashboardData();
  },

  completeCase: async (caseId: string) => {
    set({ error: null });
    const existing = await caseRepository.getCaseById(caseId);
    if (!existing) {
      return;
    }
    for (const stage of existing.stages) {
      if (stage.status !== 'COMPLETED') {
        const res = await caseRepository.completeStageWithoutCheckboxes(stage.id);
        if (res.cancelledAlarmIds.length > 0) {
          await SchedulingService.cancelAlarms(res.cancelledAlarmIds);
        }
      }
    }
    await get().fetchCaseById(caseId);
    await get().fetchDashboardData();
  },

  clearError: () => set({ error: null }),
}));
