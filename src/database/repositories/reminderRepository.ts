import { getDatabase } from '../db';
import {
  AlarmQueueEntry,
  AlarmQueueStatus,
  ReminderWithContext,
  ScheduledReminderStatus,
} from '../../types/reminder';
import { ReminderType } from '../../types/stage';
import { generateId } from '../../utils/idUtils';
import { nowIsoUtc } from '../../utils/dateUtils';

function mapReminderWithContext(
  row: Record<string, unknown>,
): ReminderWithContext {
  return {
    id: String(row.id),
    caseStageId: String(row.case_stage_id),
    triggerDatetime: String(row.trigger_datetime),
    reminderType: String(row.reminder_type) as ReminderType,
    status: String(row.status) as ScheduledReminderStatus,
    ringCount: Number(row.ring_count ?? 0),
    androidAlarmId: Number(row.android_alarm_id),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
    caseId: String(row.case_id),
    patientId: String(row.patient_id),
    patientName: String(row.patient_name),
    stageName: String(row.stage_name_snapshot),
    dueDatetime: String(row.due_datetime),
    caseCreatedAt: String(row.case_created_at),
  };
}

const REMINDER_CONTEXT_SELECT = `
  SELECT sr.*,
         cs.case_id,
         cs.stage_name_snapshot,
         cs.due_datetime,
         c.patient_id,
         c.created_at AS case_created_at,
         p.name AS patient_name
  FROM scheduled_reminders sr
  INNER JOIN case_stages cs ON sr.case_stage_id = cs.id
  INNER JOIN cases c ON cs.case_id = c.id
  INNER JOIN patients p ON c.patient_id = p.id
`;

export const reminderRepository = {
  async getUpcomingReminders(limit = 50): Promise<ReminderWithContext[]> {
    const db = await getDatabase();
    const result = await db.execute(
      `${REMINDER_CONTEXT_SELECT}
       WHERE sr.status IN ('PENDING', 'SCHEDULED', 'RINGING')
         AND c.status = 'ACTIVE'
         AND cs.status != 'COMPLETED'
       ORDER BY sr.trigger_datetime ASC
       LIMIT ?;`,
      [limit],
    );
    return result.rows.map(mapReminderWithContext);
  },

  async getRemindersByCaseId(caseId: string): Promise<ReminderWithContext[]> {
    const db = await getDatabase();
    const result = await db.execute(
      `${REMINDER_CONTEXT_SELECT}
       WHERE c.id = ?
       ORDER BY sr.trigger_datetime ASC;`,
      [caseId],
    );
    return result.rows.map(mapReminderWithContext);
  },

  async getReminderHistory(limit = 100): Promise<ReminderWithContext[]> {
    const db = await getDatabase();
    const result = await db.execute(
      `${REMINDER_CONTEXT_SELECT}
       WHERE sr.status IN ('ACKNOWLEDGED', 'MISSED', 'CANCELLED')
       ORDER BY sr.updated_at DESC
       LIMIT ?;`,
      [limit],
    );
    return result.rows.map(mapReminderWithContext);
  },

  async getReminderById(
    reminderId: string,
  ): Promise<ReminderWithContext | null> {
    const db = await getDatabase();
    const result = await db.execute(
      `${REMINDER_CONTEXT_SELECT}
       WHERE sr.id = ?
       LIMIT 1;`,
      [reminderId],
    );
    if (result.rows.length === 0) {
      return null;
    }
    return mapReminderWithContext(result.rows[0]);
  },

  async getReminderByAndroidAlarmId(
    androidAlarmId: number,
  ): Promise<ReminderWithContext | null> {
    const db = await getDatabase();
    const result = await db.execute(
      `${REMINDER_CONTEXT_SELECT}
       WHERE sr.android_alarm_id = ?
       LIMIT 1;`,
      [androidAlarmId],
    );
    if (result.rows.length === 0) {
      return null;
    }
    return mapReminderWithContext(result.rows[0]);
  },

  async getEligibleForRollingWindow(
    windowEndIsoUtc: string,
  ): Promise<ReminderWithContext[]> {
    const db = await getDatabase();
    const result = await db.execute(
      `${REMINDER_CONTEXT_SELECT}
       WHERE sr.status IN ('PENDING', 'SCHEDULED')
         AND sr.trigger_datetime <= ?
         AND c.status = 'ACTIVE'
         AND cs.status != 'COMPLETED'
       ORDER BY sr.trigger_datetime ASC, c.created_at ASC;`,
      [windowEndIsoUtc],
    );
    return result.rows.map(mapReminderWithContext);
  },

  async updateReminderStatus(
    reminderId: string,
    status: ScheduledReminderStatus,
    ringCount?: number,
    nextTriggerDatetime?: string,
  ): Promise<void> {
    const db = await getDatabase();
    const now = nowIsoUtc();

    if (ringCount !== undefined && nextTriggerDatetime !== undefined) {
      await db.execute(
        `UPDATE scheduled_reminders
         SET status = ?, ring_count = ?, trigger_datetime = ?, updated_at = ?
         WHERE id = ?;`,
        [status, ringCount, nextTriggerDatetime, now, reminderId],
      );
      return;
    }

    if (ringCount !== undefined) {
      await db.execute(
        `UPDATE scheduled_reminders
         SET status = ?, ring_count = ?, updated_at = ?
         WHERE id = ?;`,
        [status, ringCount, now, reminderId],
      );
      return;
    }

    await db.execute(
      `UPDATE scheduled_reminders
       SET status = ?, updated_at = ?
       WHERE id = ?;`,
      [status, now, reminderId],
    );
  },

  async markManyScheduled(reminderIds: string[]): Promise<void> {
    if (reminderIds.length === 0) {
      return;
    }
    const db = await getDatabase();
    const now = nowIsoUtc();
    const placeholders = reminderIds.map(() => '?').join(', ');
    await db.execute(
      `UPDATE scheduled_reminders
       SET status = 'SCHEDULED', updated_at = ?
       WHERE id IN (${placeholders}) AND status = 'PENDING';`,
      [now, ...reminderIds],
    );
  },

  async getQueueOrdered(): Promise<
    Array<AlarmQueueEntry & { reminder: ReminderWithContext }>
  > {
    const db = await getDatabase();
    const result = await db.execute(
      `SELECT aq.id AS aq_id,
              aq.reminder_id,
              aq.queue_status,
              aq.next_retry_at,
              aq.queue_position,
              aq.created_at AS aq_created_at,
              sr.*,
              cs.case_id,
              cs.stage_name_snapshot,
              cs.due_datetime,
              c.patient_id,
              c.created_at AS case_created_at,
              p.name AS patient_name
       FROM alarm_queue aq
       INNER JOIN scheduled_reminders sr ON aq.reminder_id = sr.id
       INNER JOIN case_stages cs ON sr.case_stage_id = cs.id
       INNER JOIN cases c ON cs.case_id = c.id
       INNER JOIN patients p ON c.patient_id = p.id
       WHERE aq.queue_status != 'COMPLETED'
       ORDER BY aq.queue_position ASC, c.created_at ASC;`,
    );

    return result.rows.map((row) => ({
      id: String(row.aq_id),
      reminderId: String(row.reminder_id),
      queueStatus: String(row.queue_status) as AlarmQueueStatus,
      nextRetryAt: row.next_retry_at ? String(row.next_retry_at) : null,
      queuePosition: Number(row.queue_position),
      createdAt: String(row.aq_created_at),
      reminder: mapReminderWithContext(row),
    }));
  },

  async enqueueAlarm(
    reminderId: string,
    queueStatus: AlarmQueueStatus,
    nextRetryAt: string | null = null,
  ): Promise<void> {
    const db = await getDatabase();
    const now = nowIsoUtc();

    await db.transaction(async (tx) => {
      const existing = await tx.execute(
        'SELECT id FROM alarm_queue WHERE reminder_id = ? LIMIT 1;',
        [reminderId],
      );
      if (existing.rows.length > 0) {
        await tx.execute(
          `UPDATE alarm_queue
           SET queue_status = ?, next_retry_at = ?
           WHERE reminder_id = ?;`,
          [queueStatus, nextRetryAt, reminderId],
        );
        return;
      }

      const maxRes = await tx.execute(
        'SELECT COALESCE(MAX(queue_position), -1) + 1 AS next_pos FROM alarm_queue;',
      );
      const nextPos = Number(maxRes.rows[0]?.next_pos ?? 0);

      await tx.execute(
        `INSERT INTO alarm_queue (
           id, reminder_id, queue_status, next_retry_at, queue_position, created_at
         ) VALUES (?, ?, ?, ?, ?, ?);`,
        [generateId('aq'), reminderId, queueStatus, nextRetryAt, nextPos, now],
      );
    });
  },

  async moveQueueEntryToBack(
    reminderId: string,
    nextRetryAt: string,
  ): Promise<void> {
    const db = await getDatabase();
    await db.transaction(async (tx) => {
      const maxRes = await tx.execute(
        'SELECT COALESCE(MAX(queue_position), 0) + 1 AS next_pos FROM alarm_queue;',
      );
      const nextPos = Number(maxRes.rows[0]?.next_pos ?? 1);

      await tx.execute(
        `UPDATE alarm_queue
         SET queue_status = 'RETRY_SCHEDULED',
             next_retry_at = ?,
             queue_position = ?
         WHERE reminder_id = ?;`,
        [nextRetryAt, nextPos, reminderId],
      );
    });
  },

  async removeFromQueue(reminderId: string): Promise<void> {
    const db = await getDatabase();
    await db.execute('DELETE FROM alarm_queue WHERE reminder_id = ?;', [
      reminderId,
    ]);
  },
};
