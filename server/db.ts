import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import {
  decryptField,
  encryptField,
  generateClientCode,
  hasConfiguredEncryptionKey,
} from './crypto.ts';
import { DEFAULT_SNIPPETS, buildSampleClients } from './starterData.ts';
import type {
  Client,
  ModalityChoice,
  NoteFormat,
  Palette,
  PracticeProfile,
  ProgressNote,
  PronounChoice,
  SectionCode,
  ServiceTypeChoice,
  Snippet,
  StructuredValues,
} from '../src/types.ts';

let dbInstance: DatabaseSync | null = null;
let storageMode: 'encrypted-sqlite' | 'ephemeral-memory' = 'ephemeral-memory';

export function getStorageMode(): 'encrypted-sqlite' | 'ephemeral-memory' {
  return storageMode;
}

export function getDb(): DatabaseSync {
  if (dbInstance) return dbInstance;

  // Persist to SQLite file when FIELD_ENCRYPTION_KEY is configured (or DATABASE_PATH explicitly set).
  // In unconfigured preview mode, use in-memory SQLite so ephemeral keys never create unreadable stale files.
  const explicitPath = (process.env.DATABASE_PATH || '').trim();
  const shouldPersist = hasConfiguredEncryptionKey() || Boolean(explicitPath);

  let dbPath = ':memory:';
  if (shouldPersist) {
    const resolved = explicitPath
      ? path.resolve(explicitPath)
      : path.resolve(process.cwd(), 'data', 'sessionscribe.sqlite3');
    fs.mkdirSync(path.dirname(resolved), { recursive: true });
    dbPath = resolved;
    storageMode = 'encrypted-sqlite';
  } else {
    storageMode = 'ephemeral-memory';
  }

  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec(`
    CREATE TABLE IF NOT EXISTS clinician_auth (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      username TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS practice_profile (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      default_note_format TEXT NOT NULL DEFAULT 'structured',
      palette TEXT NOT NULL DEFAULT 'default',
      practice_name TEXT NOT NULL DEFAULT '',
      address TEXT NOT NULL DEFAULT '',
      phone TEXT NOT NULL DEFAULT '',
      email TEXT NOT NULL DEFAULT '',
      fax TEXT NOT NULL DEFAULT '',
      clinician_name TEXT NOT NULL DEFAULT '',
      credentials TEXT NOT NULL DEFAULT '',
      license_number TEXT NOT NULL DEFAULT '',
      npi TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS clients (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      client_code TEXT NOT NULL UNIQUE,
      record_name TEXT NOT NULL DEFAULT '',
      preferred_name TEXT NOT NULL DEFAULT '',
      date_of_birth TEXT NOT NULL DEFAULT '',
      pronouns TEXT NOT NULL DEFAULT '',
      diagnosis_code TEXT NOT NULL DEFAULT '',
      diagnosis_description TEXT NOT NULL DEFAULT '',
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS snippets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      section TEXT NOT NULL,
      label TEXT NOT NULL,
      content TEXT NOT NULL,
      active INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS progress_notes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      client_id INTEGER NOT NULL,
      note_format TEXT NOT NULL DEFAULT 'structured',
      service_date TEXT NOT NULL,
      start_time TEXT NOT NULL,
      end_time TEXT NOT NULL,
      modality TEXT NOT NULL,
      service_type TEXT NOT NULL,
      diagnosis_code TEXT NOT NULL DEFAULT '',
      diagnosis_description TEXT NOT NULL DEFAULT '',
      additional_diagnosis_code TEXT NOT NULL DEFAULT '',
      additional_diagnosis_description TEXT NOT NULL DEFAULT '',
      subjective TEXT NOT NULL DEFAULT '',
      objective TEXT NOT NULL DEFAULT '',
      assessment TEXT NOT NULL DEFAULT '',
      plan TEXT NOT NULL DEFAULT '',
      treatment_progress TEXT NOT NULL DEFAULT '',
      risk_assessment TEXT NOT NULL DEFAULT '',
      structured_data TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'draft',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      printed_at TEXT,
      FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE RESTRICT
    );
  `);

  // Ensure singleton practice_profile exists
  const existingProfile = db.prepare('SELECT id FROM practice_profile WHERE id = 1').get();
  if (!existingProfile) {
    const envProviderName = (process.env.SESSION_SCRIBE_PROVIDER_NAME || '').trim();
    const envCredentials = (process.env.SESSION_SCRIBE_PROVIDER_CREDENTIALS || '').trim();
    db.prepare(`
      INSERT INTO practice_profile (
        id, default_note_format, palette, practice_name, address, phone, email, fax,
        clinician_name, credentials, license_number, npi
      ) VALUES (1, 'structured', 'default', '', '', '', '', '', ?, ?, '', '')
    `).run(
      encryptField(envProviderName && envProviderName !== 'Provider Name' ? envProviderName : ''),
      encryptField(envCredentials)
    );
  }

  // Seed starter snippets once if table is empty
  const snippetCountRow = db.prepare('SELECT COUNT(*) as count FROM snippets').get() as { count: number };
  if (snippetCountRow.count === 0) {
    const insertSnippet = db.prepare(`
      INSERT INTO snippets (section, label, content, active, sort_order)
      VALUES (?, ?, ?, 1, ?)
    `);
    for (const item of DEFAULT_SNIPPETS) {
      insertSnippet.run(item.section, item.label, item.content, item.sort_order);
    }
  }

  dbInstance = db;
  return db;
}

export interface ClinicianAuthRecord {
  username: string;
  password_hash: string;
  updated_at: string;
}

export function getClinicianAuth(): ClinicianAuthRecord | null {
  const db = getDb();
  const row = db
    .prepare('SELECT username, password_hash, updated_at FROM clinician_auth WHERE id = 1')
    .get() as ClinicianAuthRecord | undefined;
  return row || null;
}

export function saveClinicianAuth(username: string, passwordHash: string): void {
  const db = getDb();
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO clinician_auth (id, username, password_hash, updated_at)
    VALUES (1, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      username = excluded.username,
      password_hash = excluded.password_hash,
      updated_at = excluded.updated_at
  `).run(username, passwordHash, now);
}

export function loadPracticeProfile(): PracticeProfile {
  const db = getDb();
  const row = db.prepare('SELECT * FROM practice_profile WHERE id = 1').get() as Record<string, string>;
  return {
    default_note_format: (row.default_note_format as NoteFormat) || 'structured',
    palette: (row.palette as Palette) || 'default',
    practice_name: decryptField(row.practice_name),
    address: decryptField(row.address),
    phone: decryptField(row.phone),
    email: decryptField(row.email),
    fax: decryptField(row.fax),
    clinician_name: decryptField(row.clinician_name),
    credentials: decryptField(row.credentials),
    license_number: decryptField(row.license_number),
    npi: decryptField(row.npi),
  };
}

export function updatePracticeProfile(profile: PracticeProfile): PracticeProfile {
  const db = getDb();
  db.prepare(`
    UPDATE practice_profile
    SET default_note_format = ?,
        palette = ?,
        practice_name = ?,
        address = ?,
        phone = ?,
        email = ?,
        fax = ?,
        clinician_name = ?,
        credentials = ?,
        license_number = ?,
        npi = ?
    WHERE id = 1
  `).run(
    profile.default_note_format,
    profile.palette,
    encryptField(profile.practice_name),
    encryptField(profile.address),
    encryptField(profile.phone),
    encryptField(profile.email),
    encryptField(profile.fax),
    encryptField(profile.clinician_name),
    encryptField(profile.credentials),
    encryptField(profile.license_number),
    encryptField(profile.npi)
  );
  return loadPracticeProfile();
}

function hydrateClient(row: Record<string, unknown>): Client {
  return {
    id: String(row.id),
    client_code: String(row.client_code),
    record_name: decryptField(String(row.record_name || '')),
    preferred_name: decryptField(String(row.preferred_name || '')),
    date_of_birth: decryptField(String(row.date_of_birth || '')),
    pronouns: decryptField(String(row.pronouns || '')) as PronounChoice,
    diagnosis_code: decryptField(String(row.diagnosis_code || '')),
    diagnosis_description: decryptField(String(row.diagnosis_description || '')),
    active: Number(row.active) === 1,
    created_at: String(row.created_at),
  };
}

export function listClients(): Client[] {
  const db = getDb();
  const rows = db
    .prepare('SELECT * FROM clients ORDER BY client_code ASC')
    .all() as Record<string, unknown>[];
  return rows.map(hydrateClient);
}

export function getClientById(id: number): Client | null {
  const db = getDb();
  const row = db
    .prepare('SELECT * FROM clients WHERE id = ?')
    .get(id) as Record<string, unknown> | undefined;
  return row ? hydrateClient(row) : null;
}

export function createClient(input: {
  record_name: string;
  preferred_name: string;
  date_of_birth: string;
  pronouns: PronounChoice;
  diagnosis_code: string;
  diagnosis_description: string;
  active: boolean;
  client_code?: string;
}): Client {
  const db = getDb();
  const now = new Date().toISOString();
  let code = input.client_code || generateClientCode();
  // Ensure low-collision uniqueness
  while (db.prepare('SELECT id FROM clients WHERE client_code = ?').get(code)) {
    code = generateClientCode();
  }
  const result = db.prepare(`
    INSERT INTO clients (
      client_code, record_name, preferred_name, date_of_birth, pronouns,
      diagnosis_code, diagnosis_description, active, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    code,
    encryptField(input.record_name),
    encryptField(input.preferred_name),
    encryptField(input.date_of_birth),
    encryptField(input.pronouns),
    encryptField(input.diagnosis_code),
    encryptField(input.diagnosis_description),
    input.active ? 1 : 0,
    now
  );
  return getClientById(Number(result.lastInsertRowid))!;
}

export function updateClient(
  id: number,
  input: {
    record_name: string;
    preferred_name: string;
    date_of_birth: string;
    pronouns: PronounChoice;
    diagnosis_code: string;
    diagnosis_description: string;
    active: boolean;
  }
): Client | null {
  const db = getDb();
  const existing = getClientById(id);
  if (!existing) return null;

  db.prepare(`
    UPDATE clients
    SET record_name = ?,
        preferred_name = ?,
        date_of_birth = ?,
        pronouns = ?,
        diagnosis_code = ?,
        diagnosis_description = ?,
        active = ?
    WHERE id = ?
  `).run(
    encryptField(input.record_name),
    encryptField(input.preferred_name),
    encryptField(input.date_of_birth),
    encryptField(input.pronouns),
    encryptField(input.diagnosis_code),
    encryptField(input.diagnosis_description),
    input.active ? 1 : 0,
    id
  );
  return getClientById(id);
}

export function countNotesForClient(clientId: number): number {
  const db = getDb();
  const row = db
    .prepare('SELECT COUNT(*) as count FROM progress_notes WHERE client_id = ?')
    .get(clientId) as { count: number };
  return row.count;
}

export function deleteClientById(id: number): boolean {
  const db = getDb();
  const result = db.prepare('DELETE FROM clients WHERE id = ?').run(id);
  return Number(result.changes) > 0;
}

export function seedSampleClients(): { created: number; skipped: number } {
  const db = getDb();
  const samples = buildSampleClients();
  let created = 0;
  let skipped = 0;

  for (const sample of samples) {
    const existing = db
      .prepare('SELECT id FROM clients WHERE client_code = ?')
      .get(sample.client_code);
    if (existing) {
      skipped++;
      continue;
    }
    createClient(sample);
    created++;
  }
  return { created, skipped };
}

function computeDurationMinutes(startTime: string, endTime: string): number {
  const [sh = 0, sm = 0] = startTime.split(':').map(Number);
  const [eh = 0, em = 0] = endTime.split(':').map(Number);
  const startTotal = sh * 60 + sm;
  let endTotal = eh * 60 + em;
  if (endTotal < startTotal) {
    endTotal += 24 * 60;
  }
  return Math.max(0, endTotal - startTotal);
}

function hydrateNote(row: Record<string, unknown>): ProgressNote {
  const startTime = String(row.start_time || '');
  const endTime = String(row.end_time || '');
  const rawStructured = decryptField(String(row.structured_data || ''));
  let structuredData: StructuredValues = {};
  if (rawStructured && rawStructured !== '[Unable to decrypt]') {
    try {
      structuredData = JSON.parse(rawStructured) as StructuredValues;
    } catch {
      structuredData = {};
    }
  }

  return {
    id: String(row.id),
    client_id: String(row.client_id),
    note_format: (row.note_format as NoteFormat) || 'soap',
    service_date: String(row.service_date),
    start_time: startTime,
    end_time: endTime,
    duration_minutes: computeDurationMinutes(startTime, endTime),
    modality: (row.modality as ModalityChoice) || 'in_person',
    service_type: (row.service_type as ServiceTypeChoice) || 'individual',
    diagnosis_code: decryptField(String(row.diagnosis_code || '')),
    diagnosis_description: decryptField(String(row.diagnosis_description || '')),
    additional_diagnosis_code: decryptField(String(row.additional_diagnosis_code || '')),
    additional_diagnosis_description: decryptField(String(row.additional_diagnosis_description || '')),
    subjective: decryptField(String(row.subjective || '')),
    objective: decryptField(String(row.objective || '')),
    assessment: decryptField(String(row.assessment || '')),
    plan: decryptField(String(row.plan || '')),
    treatment_progress: decryptField(String(row.treatment_progress || '')),
    risk_assessment: decryptField(String(row.risk_assessment || '')),
    structured_data: structuredData,
    status: (row.status as 'draft' | 'printed') || 'draft',
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
    printed_at: row.printed_at ? String(row.printed_at) : undefined,
  };
}

export function listNotes(): ProgressNote[] {
  const db = getDb();
  const rows = db
    .prepare('SELECT * FROM progress_notes ORDER BY service_date DESC, start_time DESC, id DESC')
    .all() as Record<string, unknown>[];
  return rows.map(hydrateNote);
}

export function getNoteById(id: number): ProgressNote | null {
  const db = getDb();
  const row = db
    .prepare('SELECT * FROM progress_notes WHERE id = ?')
    .get(id) as Record<string, unknown> | undefined;
  return row ? hydrateNote(row) : null;
}

export interface NoteWriteInput {
  client_id: number;
  note_format: NoteFormat;
  service_date: string;
  start_time: string;
  end_time: string;
  modality: ModalityChoice;
  service_type: ServiceTypeChoice;
  diagnosis_code: string;
  diagnosis_description: string;
  additional_diagnosis_code: string;
  additional_diagnosis_description: string;
  subjective: string;
  objective: string;
  assessment: string;
  plan: string;
  treatment_progress: string;
  risk_assessment: string;
  structured_data: StructuredValues;
}

export function createNote(input: NoteWriteInput): ProgressNote {
  const db = getDb();
  const now = new Date().toISOString();
  const structuredJson =
    input.note_format === 'structured' ? JSON.stringify(input.structured_data || {}) : '';

  const result = db.prepare(`
    INSERT INTO progress_notes (
      client_id, note_format, service_date, start_time, end_time, modality, service_type,
      diagnosis_code, diagnosis_description, additional_diagnosis_code, additional_diagnosis_description,
      subjective, objective, assessment, plan, treatment_progress, risk_assessment,
      structured_data, status, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'draft', ?, ?)
  `).run(
    input.client_id,
    input.note_format,
    input.service_date,
    input.start_time,
    input.end_time,
    input.modality,
    input.service_type,
    encryptField(input.diagnosis_code),
    encryptField(input.diagnosis_description),
    encryptField(input.additional_diagnosis_code),
    encryptField(input.additional_diagnosis_description),
    encryptField(input.subjective),
    encryptField(input.objective),
    encryptField(input.assessment),
    encryptField(input.plan),
    encryptField(input.treatment_progress),
    encryptField(input.risk_assessment),
    encryptField(structuredJson),
    now,
    now
  );

  return getNoteById(Number(result.lastInsertRowid))!;
}

export function updateNote(id: number, input: NoteWriteInput): ProgressNote | null {
  const db = getDb();
  const existing = getNoteById(id);
  if (!existing) return null;

  const now = new Date().toISOString();
  // Preserve existing note_format just like Django
  const format = existing.note_format;
  const structuredJson =
    format === 'structured' ? JSON.stringify(input.structured_data || {}) : '';

  db.prepare(`
    UPDATE progress_notes
    SET client_id = ?,
        service_date = ?,
        start_time = ?,
        end_time = ?,
        modality = ?,
        service_type = ?,
        diagnosis_code = ?,
        diagnosis_description = ?,
        additional_diagnosis_code = ?,
        additional_diagnosis_description = ?,
        subjective = ?,
        objective = ?,
        assessment = ?,
        plan = ?,
        treatment_progress = ?,
        risk_assessment = ?,
        structured_data = ?,
        updated_at = ?
    WHERE id = ?
  `).run(
    input.client_id,
    input.service_date,
    input.start_time,
    input.end_time,
    input.modality,
    input.service_type,
    encryptField(input.diagnosis_code),
    encryptField(input.diagnosis_description),
    encryptField(input.additional_diagnosis_code),
    encryptField(input.additional_diagnosis_description),
    encryptField(input.subjective),
    encryptField(input.objective),
    encryptField(input.assessment),
    encryptField(input.plan),
    encryptField(input.treatment_progress),
    encryptField(input.risk_assessment),
    encryptField(structuredJson),
    now,
    id
  );

  return getNoteById(id);
}

export function markNotePrinted(id: number): ProgressNote | null {
  const db = getDb();
  const existing = getNoteById(id);
  if (!existing) return null;
  const now = new Date().toISOString();
  db.prepare(`
    UPDATE progress_notes
    SET status = 'printed', printed_at = ?, updated_at = ?
    WHERE id = ?
  `).run(now, now, id);
  return getNoteById(id);
}

export function deleteNoteById(id: number): boolean {
  const db = getDb();
  const result = db.prepare('DELETE FROM progress_notes WHERE id = ?').run(id);
  return Number(result.changes) > 0;
}

function hydrateSnippet(row: Record<string, unknown>): Snippet {
  return {
    id: String(row.id),
    section: String(row.section) as SectionCode,
    label: String(row.label),
    content: String(row.content),
    active: Number(row.active) === 1,
    sort_order: Number(row.sort_order),
  };
}

export function listSnippets(): Snippet[] {
  const db = getDb();
  const rows = db
    .prepare('SELECT * FROM snippets ORDER BY section ASC, sort_order ASC, label ASC')
    .all() as Record<string, unknown>[];
  return rows.map(hydrateSnippet);
}

export function createSnippet(input: {
  section: SectionCode;
  label: string;
  content: string;
  active: boolean;
  sort_order: number;
}): Snippet {
  const db = getDb();
  const result = db.prepare(`
    INSERT INTO snippets (section, label, content, active, sort_order)
    VALUES (?, ?, ?, ?, ?)
  `).run(input.section, input.label, input.content, input.active ? 1 : 0, input.sort_order);

  const row = db
    .prepare('SELECT * FROM snippets WHERE id = ?')
    .get(Number(result.lastInsertRowid)) as Record<string, unknown>;
  return hydrateSnippet(row);
}

export function updateSnippet(
  id: number,
  input: {
    section: SectionCode;
    label: string;
    content: string;
    active: boolean;
    sort_order: number;
  }
): Snippet | null {
  const db = getDb();
  const result = db.prepare(`
    UPDATE snippets
    SET section = ?, label = ?, content = ?, active = ?, sort_order = ?
    WHERE id = ?
  `).run(input.section, input.label, input.content, input.active ? 1 : 0, input.sort_order, id);

  if (Number(result.changes) === 0) return null;
  const row = db
    .prepare('SELECT * FROM snippets WHERE id = ?')
    .get(id) as Record<string, unknown>;
  return hydrateSnippet(row);
}

export function deleteSnippetById(id: number): boolean {
  const db = getDb();
  const result = db.prepare('DELETE FROM snippets WHERE id = ?').run(id);
  return Number(result.changes) > 0;
}

export function resetStarterSnippets(): Snippet[] {
  const db = getDb();
  db.exec('DELETE FROM snippets');
  const insertSnippet = db.prepare(`
    INSERT INTO snippets (section, label, content, active, sort_order)
    VALUES (?, ?, ?, 1, ?)
  `);
  for (const item of DEFAULT_SNIPPETS) {
    insertSnippet.run(item.section, item.label, item.content, item.sort_order);
  }
  return listSnippets();
}
