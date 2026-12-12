import { NavigatorScreenParams } from '@react-navigation/native';

export type MainTabParamList = {
  Home: undefined;
  Patients: undefined;
  Templates: undefined;
  Settings: undefined;
};

export type RootStackParamList = {
  Splash: undefined;
  PermissionSetup: { fromSettings?: boolean } | undefined;
  MainTabs: NavigatorScreenParams<MainTabParamList> | undefined;
  UpcomingReminders: undefined;
  PatientForm: { patientId?: string } | undefined;
  PatientDetails: { patientId: string };
  TemplateForm: { templateId?: string } | undefined;
  StageForm: { templateId: string; stageId?: string };
  ReminderConfig: { templateId: string; stageId: string };
  CreateCase:
    | { preselectedPatientId?: string; preselectedTemplateId?: string }
    | undefined;
  CaseConfirmation: {
    patientId: string;
    templateId: string;
    mainDatetime: string;
  };
  CaseDetails: { caseId: string };
  EditStageTime: { caseId: string; caseStageId: string };
  AlarmScreen: { reminderId: string; androidAlarmId?: number };
  ReminderHistory: undefined;
};
