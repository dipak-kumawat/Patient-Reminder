import { Stage } from './stage';

export interface Template {
  id: string;
  name: string;
  description: string;
  createdAt: string;
  updatedAt: string;
  stageCount?: number;
}

export interface TemplateWithStages extends Template {
  stages: Stage[];
}

export interface TemplateInput {
  name: string;
  description?: string;
}
