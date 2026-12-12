import { getDatabase } from '../db';
import {
  Template,
  TemplateInput,
  TemplateWithStages,
} from '../../types/template';
import { generateId } from '../../utils/idUtils';
import { nowIsoUtc } from '../../utils/dateUtils';
import { stageRepository } from './stageRepository';

function mapTemplateRow(row: Record<string, unknown>): Template {
  return {
    id: String(row.id),
    name: String(row.name),
    description: String(row.description ?? ''),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
    stageCount: row.stage_count !== undefined ? Number(row.stage_count) : undefined,
  };
}

export const templateRepository = {
  async getAll(): Promise<Template[]> {
    const db = await getDatabase();
    const result = await db.execute(
      `SELECT t.*, COUNT(s.id) AS stage_count
       FROM templates t
       LEFT JOIN stages s ON s.template_id = t.id
       GROUP BY t.id
       ORDER BY t.created_at DESC;`,
    );
    return result.rows.map(mapTemplateRow);
  },

  async getById(id: string): Promise<TemplateWithStages | null> {
    const db = await getDatabase();
    const result = await db.execute(
      'SELECT * FROM templates WHERE id = ? LIMIT 1;',
      [id],
    );
    if (result.rows.length === 0) {
      return null;
    }

    const template = mapTemplateRow(result.rows[0]);
    const stages = await stageRepository.getStagesByTemplateId(id);
    return {
      ...template,
      stageCount: stages.length,
      stages,
    };
  },

  async create(input: TemplateInput): Promise<Template> {
    const db = await getDatabase();
    const now = nowIsoUtc();
    const template: Template = {
      id: generateId('tpl'),
      name: input.name.trim(),
      description: (input.description ?? '').trim(),
      createdAt: now,
      updatedAt: now,
      stageCount: 0,
    };

    await db.execute(
      `INSERT INTO templates (id, name, description, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?);`,
      [
        template.id,
        template.name,
        template.description,
        template.createdAt,
        template.updatedAt,
      ],
    );

    return template;
  },

  async update(id: string, input: TemplateInput): Promise<Template> {
    const db = await getDatabase();
    const existing = await this.getById(id);
    if (!existing) {
      throw new Error('Template not found.');
    }

    const updatedAt = nowIsoUtc();
    const name = input.name.trim();
    const description = (input.description ?? '').trim();

    await db.execute(
      `UPDATE templates
       SET name = ?, description = ?, updated_at = ?
       WHERE id = ?;`,
      [name, description, updatedAt, id],
    );

    return {
      id: existing.id,
      name,
      description,
      createdAt: existing.createdAt,
      updatedAt,
      stageCount: existing.stages.length,
    };
  },

  /**
   * Deleting a template preserves all existing cases (cases.template_id becomes NULL via ON DELETE SET NULL
   * while snapshot fields retain the template name, stages, checkboxes, and reminders).
   */
  async delete(id: string): Promise<void> {
    const db = await getDatabase();
    await db.execute('DELETE FROM templates WHERE id = ?;', [id]);
  },
};
