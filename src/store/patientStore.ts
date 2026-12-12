import { create } from 'zustand';
import { patientRepository } from '../database/repositories/patientRepository';
import { SchedulingService } from '../services/SchedulingService';
import { Patient, PatientInput } from '../types/patient';

interface PatientState {
  patients: Patient[];
  loading: boolean;
  error: string | null;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  fetchPatients: (query?: string) => Promise<void>;
  addPatient: (input: PatientInput) => Promise<Patient>;
  updatePatient: (id: string, input: PatientInput) => Promise<Patient>;
  deletePatient: (id: string) => Promise<void>;
  clearError: () => void;
}

export const usePatientStore = create<PatientState>((set, get) => ({
  patients: [],
  loading: false,
  error: null,
  searchQuery: '',

  setSearchQuery: (query: string) => {
    set({ searchQuery: query });
  },

  fetchPatients: async (query?: string) => {
    const activeQuery = query !== undefined ? query : get().searchQuery;
    set({ loading: true, error: null });
    try {
      const patients = await patientRepository.getAll(activeQuery);
      set({ patients, loading: false });
    } catch (err) {
      set({
        loading: false,
        error: err instanceof Error ? err.message : 'Failed to load patients.',
      });
    }
  },

  addPatient: async (input: PatientInput) => {
    set({ error: null });
    const created = await patientRepository.create(input);
    await get().fetchPatients();
    return created;
  },

  updatePatient: async (id: string, input: PatientInput) => {
    set({ error: null });
    const updated = await patientRepository.update(id, input);
    await get().fetchPatients();
    return updated;
  },

  deletePatient: async (id: string) => {
    set({ error: null });
    const alarmIdsToCancel = await patientRepository.delete(id);
    if (alarmIdsToCancel.length > 0) {
      await SchedulingService.cancelAlarms(alarmIdsToCancel);
    }
    await get().fetchPatients();
  },

  clearError: () => set({ error: null }),
}));
