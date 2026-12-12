import { create } from 'zustand';
import { stageRepository } from '../database/repositories/stageRepository';
import { templateRepository } from '../database/repositories/templateRepository';
import { ReminderType, Stage, StageInput } from '../types/stage';
import {
  Template,
  TemplateInput,
  TemplateWithStages,
} from '../types/template';

interface TemplateState {
  templates: Template[];
  activeTemplate: TemplateWithStages | null;
  loading: boolean;
  error: string | null;
  fetchTemplates: () => Promise<void>;
  fetchTemplateById: (id: string) => Promise<TemplateWithStages | null>;
  addTemplate: (input: TemplateInput) => Promise<Template>;
  updateTemplate: (id: string, input: TemplateInput) => Promise<Template>;
  deleteTemplate: (id: string) => Promise<void>;
  addStage: (templateId: string, input: StageInput) => Promise<Stage>;
  updateStage: (stageId: string, input: StageInput) => Promise<Stage>;
  deleteStage: (templateId: string, stageId: string) => Promise<void>;
  reorderStages: (templateId: string, orderedStageIds: string[]) => Promise<void>;
  replaceStageReminders: (
    templateId: string,
    stageId: string,
    reminders: Array<{ offsetMinutes: number; reminderType: ReminderType }>,
  ) => Promise<void>;
  clearError: () => void;
}

export const useTemplateStore = create<TemplateState>((set, get) => ({
  templates: [],
  activeTemplate: null,
  loading: false,
  error: null,

  fetchTemplates: async () => {
    set({ loading: true, error: null });
    try {
      const templates = await templateRepository.getAll();
      set({ templates, loading: false });
    } catch (err) {
      set({
        loading: false,
        error: err instanceof Error ? err.message : 'Failed to load templates.',
      });
    }
  },

  fetchTemplateById: async (id: string) => {
    set({ loading: true, error: null });
    try {
      const template = await templateRepository.getById(id);
      set({ activeTemplate: template, loading: false });
      return template;
    } catch (err) {
      set({
        loading: false,
        error: err instanceof Error ? err.message : 'Failed to load template.',
      });
      return null;
    }
  },

  addTemplate: async (input: TemplateInput) => {
    set({ error: null });
    const created = await templateRepository.create(input);
    await get().fetchTemplates();
    return created;
  },

  updateTemplate: async (id: string, input: TemplateInput) => {
    set({ error: null });
    const updated = await templateRepository.update(id, input);
    await get().fetchTemplates();
    const refreshed = await templateRepository.getById(id);
    set({ activeTemplate: refreshed });
    return updated;
  },

  deleteTemplate: async (id: string) => {
    set({ error: null });
    await templateRepository.delete(id);
    if (get().activeTemplate?.id === id) {
      set({ activeTemplate: null });
    }
    await get().fetchTemplates();
  },

  addStage: async (templateId: string, input: StageInput) => {
    set({ error: null });
    const stage = await stageRepository.createStage(templateId, input);
    await get().fetchTemplateById(templateId);
    await get().fetchTemplates();
    return stage;
  },

  updateStage: async (stageId: string, input: StageInput) => {
    set({ error: null });
    const updated = await stageRepository.updateStage(stageId, input);
    await get().fetchTemplateById(updated.templateId);
    await get().fetchTemplates();
    return updated;
  },

  deleteStage: async (templateId: string, stageId: string) => {
    set({ error: null });
    await stageRepository.deleteStage(stageId);
    await get().fetchTemplateById(templateId);
    await get().fetchTemplates();
  },

  reorderStages: async (templateId: string, orderedStageIds: string[]) => {
    set({ error: null });
    await stageRepository.reorderStages(templateId, orderedStageIds);
    await get().fetchTemplateById(templateId);
  },

  replaceStageReminders: async (templateId, stageId, reminders) => {
    set({ error: null });
    await stageRepository.replaceStageReminders(stageId, reminders);
    await get().fetchTemplateById(templateId);
  },

  clearError: () => set({ error: null }),
}));
