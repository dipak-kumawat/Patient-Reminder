export const SCHEMA_STATEMENTS_V1: string[] = [
  `CREATE TABLE IF NOT EXISTS patients (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    phone TEXT NOT NULL DEFAULT '',
    note TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );`,

  `CREATE INDEX IF NOT EXISTS idx_patients_name ON patients (name);`,

  `CREATE TABLE IF NOT EXISTS templates (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );`,

  `CREATE TABLE IF NOT EXISTS stages (
    id TEXT PRIMARY KEY NOT NULL,
    template_id TEXT NOT NULL,
    name TEXT NOT NULL,
    position INTEGER NOT NULL,
    timing_type TEXT NOT NULL,
    timing_value INTEGER NOT NULL DEFAULT 0,
    timing_config TEXT NOT NULL DEFAULT '{}',
    FOREIGN KEY (template_id) REFERENCES templates (id) ON DELETE CASCADE
  );`,

  `CREATE INDEX IF NOT EXISTS idx_stages_template_pos ON stages (template_id, position);`,

  `CREATE TABLE IF NOT EXISTS stage_checkboxes (
    id TEXT PRIMARY KEY NOT NULL,
    stage_id TEXT NOT NULL,
    label TEXT NOT NULL,
    position INTEGER NOT NULL,
    FOREIGN KEY (stage_id) REFERENCES stages (id) ON DELETE CASCADE
  );`,

  `CREATE INDEX IF NOT EXISTS idx_stage_checkboxes_stage_pos ON stage_checkboxes (stage_id, position);`,

  `CREATE TABLE IF NOT EXISTS stage_reminders (
    id TEXT PRIMARY KEY NOT NULL,
    stage_id TEXT NOT NULL,
    offset_minutes INTEGER NOT NULL,
    reminder_type TEXT NOT NULL,
    FOREIGN KEY (stage_id) REFERENCES stages (id) ON DELETE CASCADE
  );`,

  `CREATE INDEX IF NOT EXISTS idx_stage_reminders_stage ON stage_reminders (stage_id);`,

  `CREATE TABLE IF NOT EXISTS cases (
    id TEXT PRIMARY KEY NOT NULL,
    patient_id TEXT NOT NULL,
    template_id TEXT,
    template_name_snapshot TEXT NOT NULL,
    main_datetime TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'ACTIVE',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (patient_id) REFERENCES patients (id) ON DELETE CASCADE,
    FOREIGN KEY (template_id) REFERENCES templates (id) ON DELETE SET NULL
  );`,

  `CREATE INDEX IF NOT EXISTS idx_cases_patient ON cases (patient_id);`,
  `CREATE INDEX IF NOT EXISTS idx_cases_status ON cases (status);`,

  `CREATE TABLE IF NOT EXISTS case_stages (
    id TEXT PRIMARY KEY NOT NULL,
    case_id TEXT NOT NULL,
    stage_name_snapshot TEXT NOT NULL,
    due_datetime TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'PENDING',
    position INTEGER NOT NULL,
    reminder_config_snapshot TEXT NOT NULL DEFAULT '[]',
    FOREIGN KEY (case_id) REFERENCES cases (id) ON DELETE CASCADE
  );`,

  `CREATE INDEX IF NOT EXISTS idx_case_stages_case_pos ON case_stages (case_id, position);`,
  `CREATE INDEX IF NOT EXISTS idx_case_stages_due_status ON case_stages (due_datetime, status);`,

  `CREATE TABLE IF NOT EXISTS case_checkboxes (
    id TEXT PRIMARY KEY NOT NULL,
    case_stage_id TEXT NOT NULL,
    label_snapshot TEXT NOT NULL,
    is_completed INTEGER NOT NULL DEFAULT 0,
    completed_at TEXT,
    FOREIGN KEY (case_stage_id) REFERENCES case_stages (id) ON DELETE CASCADE
  );`,

  `CREATE INDEX IF NOT EXISTS idx_case_checkboxes_stage ON case_checkboxes (case_stage_id);`,

  `CREATE TABLE IF NOT EXISTS scheduled_reminders (
    id TEXT PRIMARY KEY NOT NULL,
    case_stage_id TEXT NOT NULL,
    trigger_datetime TEXT NOT NULL,
    reminder_type TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'PENDING',
    ring_count INTEGER NOT NULL DEFAULT 0,
    android_alarm_id INTEGER NOT NULL UNIQUE,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (case_stage_id) REFERENCES case_stages (id) ON DELETE CASCADE
  );`,

  `CREATE INDEX IF NOT EXISTS idx_scheduled_reminders_stage ON scheduled_reminders (case_stage_id);`,
  `CREATE INDEX IF NOT EXISTS idx_scheduled_reminders_trigger_status ON scheduled_reminders (trigger_datetime, status);`,
  `CREATE INDEX IF NOT EXISTS idx_scheduled_reminders_alarm_id ON scheduled_reminders (android_alarm_id);`,

  `CREATE TABLE IF NOT EXISTS alarm_queue (
    id TEXT PRIMARY KEY NOT NULL,
    reminder_id TEXT NOT NULL UNIQUE,
    queue_status TEXT NOT NULL DEFAULT 'WAITING',
    next_retry_at TEXT,
    queue_position INTEGER NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (reminder_id) REFERENCES scheduled_reminders (id) ON DELETE CASCADE
  );`,

  `CREATE INDEX IF NOT EXISTS idx_alarm_queue_status_pos ON alarm_queue (queue_status, queue_position);`,

  `CREATE TABLE IF NOT EXISTS app_settings (
    key TEXT PRIMARY KEY NOT NULL,
    value TEXT NOT NULL
  );`,
];
