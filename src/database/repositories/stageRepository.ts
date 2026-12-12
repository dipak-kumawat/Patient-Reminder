import { getDatabase } from '../db';
import {
  ReminderType,
  Stage,
  StageCheckboxTemplate,
  StageInput,
  StageReminderTemplate,
  StageTimingConfig,
  StageTimingType,
} from '../../types/stage';
import { generateId } from '../../utils/idUtils';

function parseTimingConfig(raw: unknown): StageTimingConfig {
  if (typeof raw !== 'string' || !raw.trim()) {
    return {};
  }
  try {
    return JSON.parse(raw) as StageTimingConfig;
  } catch {
    return {};
  }
}

export const stageRepository = {
  async getStagesByTemplateId(templateId: string): Promise<Stage[]> {
    const db = await getDatabase();
    const stageRows = await db.execute(
      `SELECT * FROM stages
       WHERE template_id = ?
       ORDER BY position ASC;`,
      [templateId],
    );

    if (stageRows.rows.length === 0) {
      return [];
    }

    const stageIds = stageRows.rows.map((r) => String(r.id));
    const placeholders = stageIds.map(() => '?').join(', ');

    const checkboxRows = await db.execute(
      `SELECT * FROM stage_checkboxes
       WHERE stage_id IN (${placeholders})
       ORDER BY position ASC;`,
      stageIds,
    );

    const reminderRows = await db.execute(
      `SELECT * FROM stage_reminders
       WHERE stage_id IN (${placeholders})
       ORDER BY offset_minutes DESC;`,
      stageIds,
    );

    const checkboxesByStage = new Map<string, StageCheckboxTemplate[]>();
    for (const row of checkboxRows.rows) {
      const stageId = String(row.stage_id);
      const list = checkboxesByStage.get(stageId) ?? [];
      list.push({
        id: String(row.id),
        stageId,
        label: String(row.label),
        position: Number(row.position),
      });
      checkboxesByStage.set(stageId, list);
    }

    const remindersByStage = new Map<string, StageReminderTemplate[]>();
    for (const row of reminderRows.rows) {
      const stageId = String(row.stage_id);
      const list = remindersByStage.get(stageId) ?? [];
      list.push({
        id: String(row.id),
        stageId,
        offsetMinutes: Number(row.offset_minutes),
        reminderType: String(row.reminder_type) as ReminderType,
      });
      remindersByStage.set(stageId, list);
    }

    return stageRows.rows.map((row) => {
      const id = String(row.id);
      return {
        id,
        templateId: String(row.template_id),
        name: String(row.name),
        position: Number(row.position),
        timingType: String(row.timing_type) as StageTimingType,
        timingValue: Number(row.timing_value ?? 0),
        timingConfig: parseTimingConfig(row.timing_config),
        checkboxes: checkboxesByStage.get(id) ?? [],
        reminders: remindersByStage.get(id) ?? [],
      };
    });
  },

  async getStageById(stageId: string): Promise<Stage | null> {
    const db = await getDatabase();
    const result = await db.execute(
      'SELECT * FROM stages WHERE id = ? LIMIT 1;',
      [stageId],
    );
    if (result.rows.length === 0) {
      return null;
    }
    const row = result.rows[0];
    const checkboxRows = await db.execute(
      'SELECT * FROM stage_checkboxes WHERE stage_id = ? ORDER BY position ASC;',
      [stageId],
    );
    const reminderRows = await db.execute(
      'SELECT * FROM stage_reminders WHERE stage_id = ? ORDER BY offset_minutes DESC;',
      [stageId],
    );

    return {
      id: String(row.id),
      templateId: String(row.template_id),
      name: String(row.name),
      position: Number(row.position),
      timingType: String(row.timing_type) as StageTimingType,
      timingValue: Number(row.timing_value ?? 0),
      timingConfig: parseTimingConfig(row.timing_config),
      checkboxes: checkboxRows.rows.map((cb) => ({
        id: String(cb.id),
        stageId,
        label: String(cb.label),
        position: Number(cb.position),
      })),
      reminders: reminderRows.rows.map((rem) => ({
        id: String(rem.id),
        stageId,
        offsetMinutes: Number(rem.offset_minutes),
        reminderType: String(rem.reminder_type) as ReminderType,
      })),
    };
  },

  async createStage(templateId: string, input: StageInput): Promise<Stage> {
    const db = await getDatabase();
    const stageId = generateId('stg');
    let assignedPosition = input.position;

    await db.transaction(async (tx) => {
      if (assignedPosition === undefined) {
        const countRes = await tx.execute(
          'SELECT COALESCE(MAX(position), -1) + 1 AS next_pos FROM stages WHERE template_id = ?;',
          [templateId],
        );
        assignedPosition = Number(countRes.rows[0]?.next_pos ?? 0);
      }

      await tx.execute(
        `INSERT INTO stages (id, template_id, name, position, timing_type, timing_value, timing_config)
         VALUES (?, ?, ?, ?, ?, ?, ?);`,
        [
          stageId,
          templateId,
          input.name.trim(),
          assignedPosition,
          input.timingType,
          input.timingValue,
          JSON.stringify(input.timingConfig),
        ],
      );

      for (let i = 0; i < input.checkboxLabels.length; i += 1) {
        const label = input.checkboxLabels[i].trim();
        if (!label) {
          continue;
        }
        await tx.execute(
          `INSERT INTO stage_checkboxes (id, stage_id, label, position)
           VALUES (?, ?, ?, ?);`,
          [generateId('scb'), stageId, label, i],
        );
      }

      for (const rem of input.reminders) {
        await tx.execute(
          `INSERT INTO stage_reminders (id, stage_id, offset_minutes, reminder_type)
           VALUES (?, ?, ?, ?);`,
          [generateId('srm'), stageId, rem.offsetMinutes, rem.reminderType],
        );
      }
    });

    const created = await this.getStageById(stageId);
    if (!created) {
      throw new Error('Failed to load created stage.');
    }
    return created;
  },

  async updateStage(stageId: string, input: StageInput): Promise<Stage> {
    const db = await getDatabase();
    const existing = await this.getStageById(stageId);
    if (!existing) {
      throw new Error('Stage not found.');
    }

    await db.transaction(async (tx) => {
      await tx.execute(
        `UPDATE stages
         SET name = ?, position = ?, timing_type = ?, timing_value = ?, timing_config = ?
         WHERE id = ?;`,
        [
          input.name.trim(),
          input.position ?? existing.position,
          input.timingType,
          input.timingValue,
          JSON.stringify(input.timingConfig),
          stageId,
        ],
      );

      await tx.execute('DELETE FROM stage_checkboxes WHERE stage_id = ?;', [
        stageId,
      ]);
      for (let i = 0; i < input.checkboxLabels.length; i += 1) {
        const label = input.checkboxLabels[i].trim();
        if (!label) {
          continue;
        }
        await tx.execute(
          `INSERT INTO stage_checkboxes (id, stage_id, label, position)
           VALUES (?, ?, ?, ?);`,
          [generateId('scb'), stageId, label, i],
        );
      }

      await tx.execute('DELETE FROM stage_reminders WHERE stage_id = ?;', [
        stageId,
      ]);
      for (const rem of input.reminders) {
        await tx.execute(
          `INSERT INTO stage_reminders (id, stage_id, offset_minutes, reminder_type)
           VALUES (?, ?, ?, ?);`,
          [generateId('srm'), stageId, rem.offsetMinutes, rem.reminderType],
        );
      }
    });

    const updated = await this.getStageById(stageId);
    if (!updated) {
      throw new Error('Failed to reload updated stage.');
    }
    return updated;
  },

  async replaceStageReminders(
    stageId: string,
    reminders: Array<{ offsetMinutes: number; reminderType: ReminderType }>,
  ): Promise<void> {
    const db = await getDatabase();
    await db.transaction(async (tx) => {
      await tx.execute('DELETE FROM stage_reminders WHERE stage_id = ?;', [
        stageId,
      ]);
      for (const rem of reminders) {
        await tx.execute(
          `INSERT INTO stage_reminders (id, stage_id, offset_minutes, reminder_type)
           VALUES (?, ?, ?, ?);`,
          [generateId('srm'), stageId, rem.offsetMinutes, rem.reminderType],
        );
      }
    });
  },

  async deleteStage(stageId: string): Promise<void> {
    const db = await getDatabase();
    await db.transaction(async (tx) => {
      const target = await tx.execute(
        'SELECT template_id FROM stages WHERE id = ? LIMIT 1;',
        [stageId],
      );
      if (target.rows.length === 0) {
        return;
      }
      const templateId = String(target.rows[0].template_id);
      await tx.execute('DELETE FROM stages WHERE id = ?;', [stageId]);

      const remaining = await tx.execute(
        'SELECT id FROM stages WHERE template_id = ? ORDER BY position ASC;',
        [templateId],
      );
      for (let i = 0; i < remaining.rows.length; i += 1) {
        await tx.execute('UPDATE stages SET position = ? WHERE id = ?;', [
          i,
          String(remaining.rows[i].id),
        ]);
      }
    });
  },

  async reorderStages(
    templateId: string,
    orderedStageIds: string[],
  ): Promise<void> {
    const db = await getDatabase();
    await db.transaction(async (tx) => {
      for (let i = 0; i < orderedStageIds.length; i += 1) {
        await tx.execute(
          'UPDATE stages SET position = ? WHERE id = ? AND template_id = ?;',
          [i, orderedStageIds[i], templateId],
        );
      }
    });
  },
};
