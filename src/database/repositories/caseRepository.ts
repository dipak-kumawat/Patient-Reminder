import { getDatabase } from '../db';
import {
  CaseCheckbox,
  CaseRecord,
  CaseStage,
  CaseStageStatus,
  CaseStatus,
  DashboardStats,
  SchedulingConflict,
  TodayTaskItem,
} from '../../types/case';
import { ReminderType } from '../../types/stage';
import { ScheduledReminder } from '../../types/reminder';
import { generateAndroidAlarmId, generateId } from '../../utils/idUtils';
import {
  calculateReminderTriggerDatetime,
  getTodayUtcBounds,
  isTimestampInPast,
  nowIsoUtc,
} from '../../utils/dateUtils';
import { addMinutes, parseISO, subMinutes } from 'date-fns';

export interface ReminderConfigSnapshotItem {
  offsetMinutes: number;
  reminderType: ReminderType;
}

export interface CreateCaseStageInput {
  stageName: string;
  position: number;
  dueDatetime: string;
  checkboxLabels: string[];
  reminders: Array<{
    offsetMinutes: number;
    reminderType: ReminderType;
    triggerDatetime: string;
  }>;
}

export interface CreateCaseInput {
  patientId: string;
  templateId: string | null;
  templateNameSnapshot: string;
  mainDatetime: string;
  stages: CreateCaseStageInput[];
}

function parseReminderSnapshot(raw: unknown): ReminderConfigSnapshotItem[] {
  if (typeof raw !== 'string' || !raw.trim()) {
    return [];
  }
  try {
    return JSON.parse(raw) as ReminderConfigSnapshotItem[];
  } catch {
    return [];
  }
}

async function hydrateCases(caseRows: Array<Record<string, unknown>>): Promise<CaseRecord[]> {
  if (caseRows.length === 0) {
    return [];
  }

  const db = await getDatabase();
  const caseIds = caseRows.map((c) => String(c.id));
  const casePlaceholders = caseIds.map(() => '?').join(', ');

  const stageRows = await db.execute(
    `SELECT * FROM case_stages
     WHERE case_id IN (${casePlaceholders})
     ORDER BY position ASC;`,
    caseIds,
  );

  const stageIds = stageRows.rows.map((s) => String(s.id));
  const checkboxesByStage = new Map<string, CaseCheckbox[]>();

  if (stageIds.length > 0) {
    const stagePlaceholders = stageIds.map(() => '?').join(', ');
    const checkboxRows = await db.execute(
      `SELECT * FROM case_checkboxes
       WHERE case_stage_id IN (${stagePlaceholders})
       ORDER BY rowid ASC;`,
      stageIds,
    );

    for (const row of checkboxRows.rows) {
      const stageId = String(row.case_stage_id);
      const list = checkboxesByStage.get(stageId) ?? [];
      list.push({
        id: String(row.id),
        caseStageId: stageId,
        labelSnapshot: String(row.label_snapshot),
        isCompleted: Number(row.is_completed) === 1,
        completedAt: row.completed_at ? String(row.completed_at) : null,
      });
      checkboxesByStage.set(stageId, list);
    }
  }

  const stagesByCase = new Map<string, CaseStage[]>();
  for (const row of stageRows.rows) {
    const stageId = String(row.id);
    const caseId = String(row.case_id);
    const list = stagesByCase.get(caseId) ?? [];
    list.push({
      id: stageId,
      caseId,
      stageNameSnapshot: String(row.stage_name_snapshot),
      dueDatetime: String(row.due_datetime),
      status: String(row.status) as CaseStageStatus,
      position: Number(row.position),
      checkboxes: checkboxesByStage.get(stageId) ?? [],
    });
    stagesByCase.set(caseId, list);
  }

  return caseRows.map((row) => {
    const id = String(row.id);
    return {
      id,
      patientId: String(row.patient_id),
      patientName: row.patient_name ? String(row.patient_name) : undefined,
      patientPhone: row.patient_phone ? String(row.patient_phone) : undefined,
      templateId: row.template_id ? String(row.template_id) : null,
      templateNameSnapshot: String(row.template_name_snapshot),
      mainDatetime: String(row.main_datetime),
      status: String(row.status) as CaseStatus,
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
      stages: stagesByCase.get(id) ?? [],
    };
  });
}

export const caseRepository = {
  async reconcileMissedStages(): Promise<void> {
    const db = await getDatabase();
    const now = nowIsoUtc();
    await db.execute(
      `UPDATE case_stages
       SET status = 'MISSED'
       WHERE status = 'PENDING' AND due_datetime < ?;`,
      [now],
    );
  },

  async getAllCases(status?: CaseStatus): Promise<CaseRecord[]> {
    await this.reconcileMissedStages();
    const db = await getDatabase();
    const query = status
      ? `SELECT c.*, p.name AS patient_name, p.phone AS patient_phone
         FROM cases c
         INNER JOIN patients p ON c.patient_id = p.id
         WHERE c.status = ?
         ORDER BY c.main_datetime DESC;`
      : `SELECT c.*, p.name AS patient_name, p.phone AS patient_phone
         FROM cases c
         INNER JOIN patients p ON c.patient_id = p.id
         ORDER BY c.main_datetime DESC;`;
    const result = await db.execute(query, status ? [status] : []);
    return hydrateCases(result.rows);
  },

  async getCasesByPatientId(patientId: string): Promise<CaseRecord[]> {
    await this.reconcileMissedStages();
    const db = await getDatabase();
    const result = await db.execute(
      `SELECT c.*, p.name AS patient_name, p.phone AS patient_phone
       FROM cases c
       INNER JOIN patients p ON c.patient_id = p.id
       WHERE c.patient_id = ?
       ORDER BY c.created_at DESC;`,
      [patientId],
    );
    return hydrateCases(result.rows);
  },

  async getCaseById(caseId: string): Promise<CaseRecord | null> {
    await this.reconcileMissedStages();
    const db = await getDatabase();
    const result = await db.execute(
      `SELECT c.*, p.name AS patient_name, p.phone AS patient_phone
       FROM cases c
       INNER JOIN patients p ON c.patient_id = p.id
       WHERE c.id = ?
       LIMIT 1;`,
      [caseId],
    );
    const hydrated = await hydrateCases(result.rows);
    return hydrated[0] ?? null;
  },

  async getStageSnapshotConfig(
    caseStageId: string,
  ): Promise<ReminderConfigSnapshotItem[]> {
    const db = await getDatabase();
    const result = await db.execute(
      'SELECT reminder_config_snapshot FROM case_stages WHERE id = ? LIMIT 1;',
      [caseStageId],
    );
    if (result.rows.length === 0) {
      return [];
    }
    return parseReminderSnapshot(result.rows[0].reminder_config_snapshot);
  },

  /**
   * Detects whether any active case already has a pending/missed stage due within +/- 1 minute
   * of any proposed stage due date/time.
   */
  async findStageConflicts(dueDatetimes: string[]): Promise<SchedulingConflict[]> {
    if (dueDatetimes.length === 0) {
      return [];
    }

    const db = await getDatabase();
    const conflicts: SchedulingConflict[] = [];
    const seenKeys = new Set<string>();

    for (const dueIso of dueDatetimes) {
      const target = parseISO(dueIso);
      const windowStart = subMinutes(target, 1).toISOString();
      const windowEnd = addMinutes(target, 1).toISOString();

      const rows = await db.execute(
        `SELECT cs.id AS case_stage_id, cs.stage_name_snapshot, cs.due_datetime,
                c.id AS case_id, p.name AS patient_name
         FROM case_stages cs
         INNER JOIN cases c ON cs.case_id = c.id
         INNER JOIN patients p ON c.patient_id = p.id
         WHERE c.status = 'ACTIVE'
           AND cs.status IN ('PENDING', 'MISSED')
           AND cs.due_datetime >= ?
           AND cs.due_datetime <= ?;`,
        [windowStart, windowEnd],
      );

      for (const row of rows.rows) {
        const key = `${String(row.case_id)}_${String(row.case_stage_id)}`;
        if (seenKeys.has(key)) {
          continue;
        }
        seenKeys.add(key);
        conflicts.push({
          caseId: String(row.case_id),
          patientName: String(row.patient_name),
          stageName: String(row.stage_name_snapshot),
          dueDatetime: String(row.due_datetime),
        });
      }
    }

    return conflicts;
  },

  async createCaseFromSnapshot(input: CreateCaseInput): Promise<{
    caseRecord: CaseRecord;
    createdReminders: ScheduledReminder[];
  }> {
    const db = await getDatabase();
    const now = nowIsoUtc();
    const caseId = generateId('cas');
    const createdReminders: ScheduledReminder[] = [];

    await db.transaction(async (tx) => {
      await tx.execute(
        `INSERT INTO cases (
           id, patient_id, template_id, template_name_snapshot,
           main_datetime, status, created_at, updated_at
         ) VALUES (?, ?, ?, ?, ?, 'ACTIVE', ?, ?);`,
        [
          caseId,
          input.patientId,
          input.templateId,
          input.templateNameSnapshot,
          input.mainDatetime,
          now,
          now,
        ],
      );

      for (const stage of input.stages) {
        const caseStageId = generateId('csg');
        const reminderSnapshot: ReminderConfigSnapshotItem[] = stage.reminders.map(
          (r) => ({
            offsetMinutes: r.offsetMinutes,
            reminderType: r.reminderType,
          }),
        );

        await tx.execute(
          `INSERT INTO case_stages (
             id, case_id, stage_name_snapshot, due_datetime,
             status, position, reminder_config_snapshot
           ) VALUES (?, ?, ?, ?, 'PENDING', ?, ?);`,
          [
            caseStageId,
            caseId,
            stage.stageName,
            stage.dueDatetime,
            stage.position,
            JSON.stringify(reminderSnapshot),
          ],
        );

        for (const label of stage.checkboxLabels) {
          const trimmedLabel = label.trim();
          if (!trimmedLabel) {
            continue;
          }
          await tx.execute(
            `INSERT INTO case_checkboxes (
               id, case_stage_id, label_snapshot, is_completed, completed_at
             ) VALUES (?, ?, ?, 0, NULL);`,
            [generateId('ccb'), caseStageId, trimmedLabel],
          );
        }

        for (let rIdx = 0; rIdx < stage.reminders.length; rIdx += 1) {
          const rem = stage.reminders[rIdx];
          if (isTimestampInPast(rem.triggerDatetime)) {
            continue;
          }

          const reminderId = generateId('rem');
          const androidAlarmId = generateAndroidAlarmId(`${reminderId}_${rIdx}`);
          const reminder: ScheduledReminder = {
            id: reminderId,
            caseStageId,
            triggerDatetime: rem.triggerDatetime,
            reminderType: rem.reminderType,
            status: 'PENDING',
            ringCount: 0,
            androidAlarmId,
            createdAt: now,
            updatedAt: now,
          };

          await tx.execute(
            `INSERT INTO scheduled_reminders (
               id, case_stage_id, trigger_datetime, reminder_type,
               status, ring_count, android_alarm_id, created_at, updated_at
             ) VALUES (?, ?, ?, ?, 'PENDING', 0, ?, ?, ?);`,
            [
              reminder.id,
              reminder.caseStageId,
              reminder.triggerDatetime,
              reminder.reminderType,
              reminder.androidAlarmId,
              reminder.createdAt,
              reminder.updatedAt,
            ],
          );

          createdReminders.push(reminder);
        }
      }
    });

    const caseRecord = await this.getCaseById(caseId);
    if (!caseRecord) {
      throw new Error('Failed to load created case.');
    }
    return { caseRecord, createdReminders };
  },

  async toggleCheckbox(caseCheckboxId: string): Promise<{
    caseId: string;
    caseStageId: string;
    stageCompleted: boolean;
    caseCompleted: boolean;
    cancelledAlarmIds: number[];
  }> {
    const db = await getDatabase();
    const now = nowIsoUtc();
    let caseId = '';
    let caseStageId = '';
    let stageCompleted = false;
    let caseCompleted = false;
    let cancelledAlarmIds: number[] = [];

    await db.transaction(async (tx) => {
      const cbRes = await tx.execute(
        `SELECT cb.*, cs.case_id, cs.due_datetime
         FROM case_checkboxes cb
         INNER JOIN case_stages cs ON cb.case_stage_id = cs.id
         WHERE cb.id = ? LIMIT 1;`,
        [caseCheckboxId],
      );
      if (cbRes.rows.length === 0) {
        throw new Error('Checklist item not found.');
      }

      const row = cbRes.rows[0];
      caseStageId = String(row.case_stage_id);
      caseId = String(row.case_id);
      const nextCompleted = Number(row.is_completed) === 1 ? 0 : 1;
      const completedAt = nextCompleted === 1 ? now : null;

      await tx.execute(
        `UPDATE case_checkboxes
         SET is_completed = ?, completed_at = ?
         WHERE id = ?;`,
        [nextCompleted, completedAt, caseCheckboxId],
      );

      const remainingRes = await tx.execute(
        `SELECT COUNT(*) AS remaining
         FROM case_checkboxes
         WHERE case_stage_id = ? AND is_completed = 0;`,
        [caseStageId],
      );
      const remainingCount = Number(remainingRes.rows[0]?.remaining ?? 0);

      if (remainingCount === 0) {
        stageCompleted = true;
        await tx.execute(
          `UPDATE case_stages SET status = 'COMPLETED' WHERE id = ?;`,
          [caseStageId],
        );

        const activeAlarms = await tx.execute(
          `SELECT id, android_alarm_id
           FROM scheduled_reminders
           WHERE case_stage_id = ?
             AND status IN ('PENDING', 'SCHEDULED', 'RINGING');`,
          [caseStageId],
        );
        cancelledAlarmIds = activeAlarms.rows.map((a) =>
          Number(a.android_alarm_id),
        );

        await tx.execute(
          `DELETE FROM alarm_queue
           WHERE reminder_id IN (
             SELECT id FROM scheduled_reminders WHERE case_stage_id = ?
           );`,
          [caseStageId],
        );

        await tx.execute(
          `UPDATE scheduled_reminders
           SET status = 'CANCELLED', updated_at = ?
           WHERE case_stage_id = ?
             AND status IN ('PENDING', 'SCHEDULED', 'RINGING');`,
          [now, caseStageId],
        );
      } else {
        stageCompleted = false;
        const dueIso = String(row.due_datetime);
        const revertedStatus: CaseStageStatus = isTimestampInPast(dueIso)
          ? 'MISSED'
          : 'PENDING';
        await tx.execute(
          `UPDATE case_stages SET status = ? WHERE id = ?;`,
          [revertedStatus, caseStageId],
        );
      }

      const pendingStagesRes = await tx.execute(
        `SELECT COUNT(*) AS open_stages
         FROM case_stages
         WHERE case_id = ? AND status != 'COMPLETED';`,
        [caseId],
      );
      const openStages = Number(pendingStagesRes.rows[0]?.open_stages ?? 0);
      caseCompleted = openStages === 0;

      await tx.execute(
        `UPDATE cases SET status = ?, updated_at = ? WHERE id = ?;`,
        [caseCompleted ? 'COMPLETED' : 'ACTIVE', now, caseId],
      );
    });

    return {
      caseId,
      caseStageId,
      stageCompleted,
      caseCompleted,
      cancelledAlarmIds,
    };
  },

  async completeStageWithoutCheckboxes(caseStageId: string): Promise<{
    caseId: string;
    caseCompleted: boolean;
    cancelledAlarmIds: number[];
  }> {
    const db = await getDatabase();
    const now = nowIsoUtc();
    let caseId = '';
    let caseCompleted = false;
    let cancelledAlarmIds: number[] = [];

    await db.transaction(async (tx) => {
      const stageRes = await tx.execute(
        'SELECT case_id FROM case_stages WHERE id = ? LIMIT 1;',
        [caseStageId],
      );
      if (stageRes.rows.length === 0) {
        throw new Error('Stage not found.');
      }
      caseId = String(stageRes.rows[0].case_id);

      await tx.execute(
        `UPDATE case_stages SET status = 'COMPLETED' WHERE id = ?;`,
        [caseStageId],
      );

      const activeAlarms = await tx.execute(
        `SELECT android_alarm_id
         FROM scheduled_reminders
         WHERE case_stage_id = ?
           AND status IN ('PENDING', 'SCHEDULED', 'RINGING');`,
        [caseStageId],
      );
      cancelledAlarmIds = activeAlarms.rows.map((a) =>
        Number(a.android_alarm_id),
      );

      await tx.execute(
        `DELETE FROM alarm_queue
         WHERE reminder_id IN (
           SELECT id FROM scheduled_reminders WHERE case_stage_id = ?
         );`,
        [caseStageId],
      );

      await tx.execute(
        `UPDATE scheduled_reminders
         SET status = 'CANCELLED', updated_at = ?
         WHERE case_stage_id = ?
           AND status IN ('PENDING', 'SCHEDULED', 'RINGING');`,
        [now, caseStageId],
      );

      const pendingStagesRes = await tx.execute(
        `SELECT COUNT(*) AS open_stages
         FROM case_stages
         WHERE case_id = ? AND status != 'COMPLETED';`,
        [caseId],
      );
      caseCompleted = Number(pendingStagesRes.rows[0]?.open_stages ?? 0) === 0;

      await tx.execute(
        `UPDATE cases SET status = ?, updated_at = ? WHERE id = ?;`,
        [caseCompleted ? 'COMPLETED' : 'ACTIVE', now, caseId],
      );
    });

    return { caseId, caseCompleted, cancelledAlarmIds };
  },

  /**
   * Updates only the target stage's due time, preserves checkbox state and other stages,
   * cancels previous pending reminders for this stage, and creates new future reminders.
   */
  async updateStageDueTime(
    caseStageId: string,
    newDueDatetime: string,
  ): Promise<{
    caseId: string;
    cancelledAlarmIds: number[];
    newReminders: ScheduledReminder[];
  }> {
    const db = await getDatabase();
    const now = nowIsoUtc();
    let caseId = '';
    let cancelledAlarmIds: number[] = [];
    const newReminders: ScheduledReminder[] = [];

    await db.transaction(async (tx) => {
      const stageRes = await tx.execute(
        'SELECT * FROM case_stages WHERE id = ? LIMIT 1;',
        [caseStageId],
      );
      if (stageRes.rows.length === 0) {
        throw new Error('Case stage not found.');
      }

      const stageRow = stageRes.rows[0];
      caseId = String(stageRow.case_id);
      const currentStatus = String(stageRow.status) as CaseStageStatus;
      const reminderConfigs = parseReminderSnapshot(
        stageRow.reminder_config_snapshot,
      );

      const nextStatus: CaseStageStatus =
        currentStatus === 'COMPLETED'
          ? 'COMPLETED'
          : isTimestampInPast(newDueDatetime)
          ? 'MISSED'
          : 'PENDING';

      await tx.execute(
        `UPDATE case_stages
         SET due_datetime = ?, status = ?
         WHERE id = ?;`,
        [newDueDatetime, nextStatus, caseStageId],
      );

      const existingAlarms = await tx.execute(
        `SELECT android_alarm_id
         FROM scheduled_reminders
         WHERE case_stage_id = ?
           AND status IN ('PENDING', 'SCHEDULED', 'RINGING');`,
        [caseStageId],
      );
      cancelledAlarmIds = existingAlarms.rows.map((r) =>
        Number(r.android_alarm_id),
      );

      await tx.execute(
        `DELETE FROM alarm_queue
         WHERE reminder_id IN (
           SELECT id FROM scheduled_reminders WHERE case_stage_id = ?
         );`,
        [caseStageId],
      );

      await tx.execute(
        `UPDATE scheduled_reminders
         SET status = 'CANCELLED', updated_at = ?
         WHERE case_stage_id = ?
           AND status IN ('PENDING', 'SCHEDULED', 'RINGING');`,
        [now, caseStageId],
      );

      if (nextStatus !== 'COMPLETED') {
        for (let idx = 0; idx < reminderConfigs.length; idx += 1) {
          const cfg = reminderConfigs[idx];
          const triggerDatetime = calculateReminderTriggerDatetime(
            newDueDatetime,
            cfg.offsetMinutes,
          );
          if (isTimestampInPast(triggerDatetime)) {
            continue;
          }

          const reminderId = generateId('rem');
          const androidAlarmId = generateAndroidAlarmId(`${reminderId}_${idx}`);
          const reminder: ScheduledReminder = {
            id: reminderId,
            caseStageId,
            triggerDatetime,
            reminderType: cfg.reminderType,
            status: 'PENDING',
            ringCount: 0,
            androidAlarmId,
            createdAt: now,
            updatedAt: now,
          };

          await tx.execute(
            `INSERT INTO scheduled_reminders (
               id, case_stage_id, trigger_datetime, reminder_type,
               status, ring_count, android_alarm_id, created_at, updated_at
             ) VALUES (?, ?, ?, ?, 'PENDING', 0, ?, ?, ?);`,
            [
              reminder.id,
              reminder.caseStageId,
              reminder.triggerDatetime,
              reminder.reminderType,
              reminder.androidAlarmId,
              reminder.createdAt,
              reminder.updatedAt,
            ],
          );

          newReminders.push(reminder);
        }
      }

      await tx.execute('UPDATE cases SET updated_at = ? WHERE id = ?;', [
        now,
        caseId,
      ]);
    });

    return { caseId, cancelledAlarmIds, newReminders };
  },

  async deleteCase(caseId: string): Promise<number[]> {
    const db = await getDatabase();
    let alarmIdsToCancel: number[] = [];

    await db.transaction(async (tx) => {
      const alarmRows = await tx.execute(
        `SELECT sr.android_alarm_id
         FROM scheduled_reminders sr
         INNER JOIN case_stages cs ON sr.case_stage_id = cs.id
         WHERE cs.case_id = ?
           AND sr.status IN ('PENDING', 'SCHEDULED', 'RINGING');`,
        [caseId],
      );
      alarmIdsToCancel = alarmRows.rows.map((r) => Number(r.android_alarm_id));

      await tx.execute('DELETE FROM cases WHERE id = ?;', [caseId]);
    });

    return alarmIdsToCancel;
  },

  async getDashboardStats(): Promise<DashboardStats> {
    await this.reconcileMissedStages();
    const db = await getDatabase();
    const { startUtc, endUtc } = getTodayUtcBounds();

    const [
      patientsRes,
      activeCasesRes,
      pendingStagesRes,
      completedTodayRes,
      missedStagesRes,
    ] = await Promise.all([
      db.execute('SELECT COUNT(*) AS count FROM patients;'),
      db.execute(
        "SELECT COUNT(*) AS count FROM cases WHERE status = 'ACTIVE';",
      ),
      db.execute(
        `SELECT COUNT(*) AS count
         FROM case_stages cs
         INNER JOIN cases c ON cs.case_id = c.id
         WHERE c.status = 'ACTIVE' AND cs.status = 'PENDING';`,
      ),
      db.execute(
        `SELECT COUNT(DISTINCT cs.id) AS count
         FROM case_stages cs
         LEFT JOIN case_checkboxes cb ON cb.case_stage_id = cs.id
         WHERE cs.status = 'COMPLETED'
           AND (
             (cb.completed_at >= ? AND cb.completed_at <= ?)
             OR (cb.id IS NULL AND cs.due_datetime >= ? AND cs.due_datetime <= ?)
           );`,
        [startUtc, endUtc, startUtc, endUtc],
      ),
      db.execute(
        `SELECT COUNT(*) AS count
         FROM case_stages cs
         INNER JOIN cases c ON cs.case_id = c.id
         WHERE c.status = 'ACTIVE' AND cs.status = 'MISSED';`,
      ),
    ]);

    return {
      totalPatients: Number(patientsRes.rows[0]?.count ?? 0),
      activeCases: Number(activeCasesRes.rows[0]?.count ?? 0),
      pendingStages: Number(pendingStagesRes.rows[0]?.count ?? 0),
      completedStagesToday: Number(completedTodayRes.rows[0]?.count ?? 0),
      missedStages: Number(missedStagesRes.rows[0]?.count ?? 0),
    };
  },

  async getTodayTasks(): Promise<TodayTaskItem[]> {
    await this.reconcileMissedStages();
    const db = await getDatabase();
    const { startUtc, endUtc } = getTodayUtcBounds();

    const result = await db.execute(
      `SELECT cs.id AS case_stage_id,
              cs.case_id,
              cs.stage_name_snapshot,
              cs.due_datetime,
              cs.status,
              c.patient_id,
              p.name AS patient_name,
              COUNT(cb.id) AS total_checkboxes,
              COALESCE(SUM(CASE WHEN cb.is_completed = 1 THEN 1 ELSE 0 END), 0) AS completed_checkboxes
       FROM case_stages cs
       INNER JOIN cases c ON cs.case_id = c.id
       INNER JOIN patients p ON c.patient_id = p.id
       LEFT JOIN case_checkboxes cb ON cb.case_stage_id = cs.id
       WHERE c.status = 'ACTIVE'
         AND cs.status IN ('PENDING', 'MISSED')
         AND cs.due_datetime >= ?
         AND cs.due_datetime <= ?
       GROUP BY cs.id
       ORDER BY cs.due_datetime ASC;`,
      [startUtc, endUtc],
    );

    return result.rows.map((row) => ({
      caseStageId: String(row.case_stage_id),
      caseId: String(row.case_id),
      patientId: String(row.patient_id),
      patientName: String(row.patient_name),
      stageName: String(row.stage_name_snapshot),
      dueDatetime: String(row.due_datetime),
      status: String(row.status) as CaseStageStatus,
      completedCheckboxes: Number(row.completed_checkboxes ?? 0),
      totalCheckboxes: Number(row.total_checkboxes ?? 0),
    }));
  },
};
