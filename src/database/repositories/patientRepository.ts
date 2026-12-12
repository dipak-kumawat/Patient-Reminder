import { getDatabase } from '../db';
import { Patient, PatientInput } from '../../types/patient';
import { generateId } from '../../utils/idUtils';
import { nowIsoUtc } from '../../utils/dateUtils';

function mapPatientRow(row: Record<string, unknown>): Patient {
  return {
    id: String(row.id),
    name: String(row.name),
    phone: String(row.phone ?? ''),
    note: String(row.note ?? ''),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export const patientRepository = {
  async getAll(searchQuery = ''): Promise<Patient[]> {
    const db = await getDatabase();
    const trimmed = searchQuery.trim();
    if (!trimmed) {
      const result = await db.execute(
        'SELECT * FROM patients ORDER BY name COLLATE NOCASE ASC;',
      );
      return result.rows.map(mapPatientRow);
    }

    const pattern = `%${trimmed}%`;
    const result = await db.execute(
      `SELECT * FROM patients
       WHERE name LIKE ? OR phone LIKE ? OR note LIKE ?
       ORDER BY name COLLATE NOCASE ASC;`,
      [pattern, pattern, pattern],
    );
    return result.rows.map(mapPatientRow);
  },

  async getById(id: string): Promise<Patient | null> {
    const db = await getDatabase();
    const result = await db.execute(
      'SELECT * FROM patients WHERE id = ? LIMIT 1;',
      [id],
    );
    if (result.rows.length === 0) {
      return null;
    }
    return mapPatientRow(result.rows[0]);
  },

  async create(input: PatientInput): Promise<Patient> {
    const db = await getDatabase();
    const now = nowIsoUtc();
    const patient: Patient = {
      id: generateId('pat'),
      name: input.name.trim(),
      phone: (input.phone ?? '').trim(),
      note: (input.note ?? '').trim(),
      createdAt: now,
      updatedAt: now,
    };

    await db.execute(
      `INSERT INTO patients (id, name, phone, note, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?);`,
      [
        patient.id,
        patient.name,
        patient.phone,
        patient.note,
        patient.createdAt,
        patient.updatedAt,
      ],
    );

    return patient;
  },

  async update(id: string, input: PatientInput): Promise<Patient> {
    const db = await getDatabase();
    const existing = await this.getById(id);
    if (!existing) {
      throw new Error('Patient record not found.');
    }

    const updatedAt = nowIsoUtc();
    const updated: Patient = {
      ...existing,
      name: input.name.trim(),
      phone: (input.phone ?? '').trim(),
      note: (input.note ?? '').trim(),
      updatedAt,
    };

    await db.execute(
      `UPDATE patients
       SET name = ?, phone = ?, note = ?, updated_at = ?
       WHERE id = ?;`,
      [updated.name, updated.phone, updated.note, updated.updatedAt, id],
    );

    return updated;
  },

  async getCaseCounts(
    patientId: string,
  ): Promise<{ activeCount: number; completedCount: number }> {
    const db = await getDatabase();
    const result = await db.execute(
      `SELECT
         SUM(CASE WHEN status = 'ACTIVE' THEN 1 ELSE 0 END) AS active_count,
         SUM(CASE WHEN status = 'COMPLETED' THEN 1 ELSE 0 END) AS completed_count
       FROM cases
       WHERE patient_id = ?;`,
      [patientId],
    );
    const row = result.rows[0] ?? {};
    return {
      activeCount: Number(row.active_count ?? 0),
      completedCount: Number(row.completed_count ?? 0),
    };
  },

  /**
   * Deletes the patient and cascades to associated cases/stages/reminders inside a transaction.
   * Returns android_alarm_id values that must be cancelled on the native side.
   */
  async delete(id: string): Promise<number[]> {
    const db = await getDatabase();
    let alarmIdsToCancel: number[] = [];

    await db.transaction(async (tx) => {
      const alarmRows = await tx.execute(
        `SELECT sr.android_alarm_id
         FROM scheduled_reminders sr
         INNER JOIN case_stages cs ON sr.case_stage_id = cs.id
         INNER JOIN cases c ON cs.case_id = c.id
         WHERE c.patient_id = ?
           AND sr.status IN ('PENDING', 'SCHEDULED', 'RINGING');`,
        [id],
      );
      alarmIdsToCancel = alarmRows.rows.map((r) => Number(r.android_alarm_id));

      await tx.execute('DELETE FROM patients WHERE id = ?;', [id]);
    });

    return alarmIdsToCancel;
  },
};
