import { ReminderType } from './stage';

export type CaseStatus = 'ACTIVE' | 'COMPLETED';
export type CaseStageStatus = 'PENDING' | 'COMPLETED' | 'MISSED';

export interface CaseCheckbox {
  id: string;
  caseStageId: string;
  labelSnapshot: string;
  isCompleted: boolean;
  completedAt: string | null;
}

export interface CaseStage {
  id: string;
  caseId: string;
  stageNameSnapshot: string;
  dueDatetime: string; // ISO UTC timestamp
  status: CaseStageStatus;
  position: number;
  checkboxes: CaseCheckbox[];
}

export interface CaseRecord {
  id: string;
  patientId: string;
  patientName?: string;
  patientPhone?: string;
  templateId: string | null;
  templateNameSnapshot: string;
  mainDatetime: string; // ISO UTC timestamp
  status: CaseStatus;
  createdAt: string;
  updatedAt: string;
  stages: CaseStage[];
}

export interface CalculatedStagePreview {
  tempId: string;
  stageName: string;
  position: number;
  dueDatetime: string;
  checkboxLabels: string[];
  reminders: Array<{
    offsetMinutes: number;
    reminderType: ReminderType;
    triggerDatetime: string;
    isInPast: boolean;
  }>;
}

export interface SchedulingConflict {
  caseId: string;
  patientName: string;
  stageName: string;
  dueDatetime: string;
}

export interface DashboardStats {
  totalPatients: number;
  activeCases: number;
  pendingStages: number;
  completedStagesToday: number;
  missedStages: number;
}

export interface TodayTaskItem {
  caseStageId: string;
  caseId: string;
  patientId: string;
  patientName: string;
  stageName: string;
  dueDatetime: string;
  status: CaseStageStatus;
  completedCheckboxes: number;
  totalCheckboxes: number;
}
