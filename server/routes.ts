import { Router } from 'express';
import type { Request, Response } from 'express';
import {
  authenticateClinician,
  changeClinicianPassword,
  claimInitialAdminPassword,
  consumeDeleteToken,
  createSession,
  destroySession,
  extractBearerToken,
  getActiveSession,
  getConfiguredEnvUsername,
  isAuthInitialized,
  isEnvPasswordConfigured,
  issueDeleteToken,
  requireAuth,
  rotateSession,
  SESSION_TTL_MS,
  type AuthenticatedRequest,
} from './auth.ts';
import {
  countNotesForClient,
  createClient,
  createNote,
  createSnippet,
  deleteClientById,
  deleteNoteById,
  deleteSnippetById,
  getClientById,
  getNoteById,
  getStorageMode,
  listClients,
  listNotes,
  listSnippets,
  loadPracticeProfile,
  markNotePrinted,
  resetStarterSnippets,
  seedSampleClients,
  updateClient,
  updateNote,
  updatePracticeProfile,
  updateSnippet,
} from './db.ts';
import type {
  ModalityChoice,
  NoteFormat,
  Palette,
  PronounChoice,
  SectionCode,
  ServiceTypeChoice,
  StructuredValues,
} from '../src/types.ts';

const VALID_PALETTES = new Set<Palette>(['default', 'dreamland', 'fiery-ocean', 'rustic-chic']);
const VALID_FORMATS = new Set<NoteFormat>(['soap', 'structured']);
const VALID_PRONOUNS = new Set<PronounChoice>([
  '',
  'she/her',
  'he/him',
  'they/them',
  'use-name',
  'other',
  'not-provided',
]);
const VALID_MODALITIES = new Set<ModalityChoice>(['in_person', 'telehealth', 'telephone']);
const VALID_SERVICES = new Set<ServiceTypeChoice>(['individual', 'family', 'couples', 'group']);
const VALID_SECTIONS = new Set<SectionCode>(['S', 'O', 'A', 'P']);

const ICD_VERSION = 'FY2026 ICD-10-CM (effective April 1–September 30, 2026)';

function asStr(val: unknown, maxLen = 20000): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function asRawStr(val: unknown, maxLen = 20000): string {
  if (typeof val !== 'string') return '';
  return val.slice(0, maxLen);
}

function parsePositiveInt(val: unknown): number | null {
  const num = Number(val);
  if (!Number.isInteger(num) || num <= 0) return null;
  return num;
}

function computeEndTime(startTime: string, durationMinutes: number): string | null {
  const match = /^(\d{2}):(\d{2})$/.exec(startTime);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;
  if (!Number.isInteger(durationMinutes) || durationMinutes < 1 || durationMinutes > 1439) {
    return null;
  }
  const total = (hours * 60 + minutes + durationMinutes) % (24 * 60);
  const endH = String(Math.floor(total / 60)).padStart(2, '0');
  const endM = String(total % 60).padStart(2, '0');
  return `${endH}:${endM}`;
}

function sanitizeStructured(raw: unknown): StructuredValues {
  if (!raw || typeof raw !== 'object') return {};
  const obj = raw as Record<string, unknown>;

  const sanitizeTopics = Array.isArray(obj.topics)
    ? obj.topics.slice(0, 50).map((r) => {
        const row = (r && typeof r === 'object' ? r : {}) as Record<string, unknown>;
        return { category: asStr(row.category, 100), notes: asRawStr(row.notes, 20000) };
      }).filter((r) => r.category)
    : [];

  const sanitizeGoals = Array.isArray(obj.goals)
    ? obj.goals.slice(0, 50).map((r) => {
        const row = (r && typeof r === 'object' ? r : {}) as Record<string, unknown>;
        return { goal: asStr(row.goal, 2000), outcome: asRawStr(row.outcome, 20000) };
      }).filter((r) => r.goal || r.outcome)
    : [];

  const sanitizeInterventions = Array.isArray(obj.interventions)
    ? obj.interventions.slice(0, 50).map((r) => {
        const row = (r && typeof r === 'object' ? r : {}) as Record<string, unknown>;
        return { category: asStr(row.category, 100), notes: asRawStr(row.notes, 20000) };
      }).filter((r) => r.category)
    : [];

  const sanitizeSymptoms = Array.isArray(obj.symptoms)
    ? obj.symptoms.slice(0, 50).map((r) => {
        const row = (r && typeof r === 'object' ? r : {}) as Record<string, unknown>;
        let severity = asStr(row.severity, 10);
        if (severity !== '') {
          const n = Number(severity);
          if (!Number.isInteger(n) || n < 0 || n > 10) severity = '';
          else severity = String(n);
        }
        return {
          symptom: asStr(row.symptom, 500),
          severity,
          change: asStr(row.change, 100),
        };
      }).filter((r) => r.symptom || r.severity !== '' || r.change)
    : [];

  return {
    attendance: asStr(obj.attendance, 60),
    cpt: asStr(obj.cpt, 30),
    attendance_notes: asRawStr(obj.attendance_notes, 20000),
    mood: asStr(obj.mood, 60),
    affect: asStr(obj.affect, 60),
    mental_status: asRawStr(obj.mental_status, 20000),
    sleep: asStr(obj.sleep, 60),
    participation: asStr(obj.participation, 60),
    follow_through: asRawStr(obj.follow_through, 20000),
    response: asRawStr(obj.response, 20000),
    observations: asRawStr(obj.observations, 20000),
    suicide: asRawStr(obj.suicide, 20000),
    violence: asRawStr(obj.violence, 20000),
    clinical_assessment: asRawStr(obj.clinical_assessment, 20000),
    diagnosis_change: asStr(obj.diagnosis_change, 60),
    diagnosis_rationale: asRawStr(obj.diagnosis_rationale, 20000),
    plan_change: asStr(obj.plan_change, 60),
    plan_rationale: asRawStr(obj.plan_rationale, 20000),
    homework: asRawStr(obj.homework, 20000),
    next_appointment: asStr(obj.next_appointment, 200),
    referral: asRawStr(obj.referral, 20000),
    topics: sanitizeTopics,
    goals: sanitizeGoals,
    interventions: sanitizeInterventions,
    symptoms: sanitizeSymptoms,
  };
}

export function createApiRouter(): Router {
  const router = Router();

  // Public health check
  router.get('/health', (_req: Request, res: Response) => {
    res.type('text/plain').send('ok');
  });

  // Auth status (no sensitive data exposed)
  router.get('/auth/status', (req: Request, res: Response) => {
    const session = getActiveSession(req);
    res.json({
      initialized: isAuthInitialized(),
      authenticated: Boolean(session),
      username: session ? session.username : undefined,
      defaultUsername: getConfiguredEnvUsername(),
      envPasswordManaged: isEnvPasswordConfigured(),
      sessionTimeoutMs: SESSION_TTL_MS,
    });
  });

  // First-run clinician password claim (only active when no env password & no stored clinician hash)
  router.post('/auth/setup', (req: Request, res: Response) => {
    const username = asStr(req.body?.username, 100) || getConfiguredEnvUsername();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const confirmPassword =
      typeof req.body?.confirmPassword === 'string' ? req.body.confirmPassword : '';

    if (password !== confirmPassword) {
      res.status(400).json({ error: 'Password and confirmation do not match.' });
      return;
    }

    const result = claimInitialAdminPassword(username, password);
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }

    const session = createSession(username);
    res.status(201).json({
      token: session.token,
      username: session.username,
      expiresAt: session.expiresAt,
    });
  });

  // Login
  router.post('/auth/login', (req: Request, res: Response) => {
    if (!isAuthInitialized()) {
      res.status(400).json({ error: 'Clinician account has not been initialized yet.' });
      return;
    }
    const username = asStr(req.body?.username, 100);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const auth = authenticateClinician(username, password);
    if (!auth.ok || !auth.username) {
      res.status(401).json({ error: 'The username or password was not accepted.' });
      return;
    }
    const session = createSession(auth.username);
    res.json({
      token: session.token,
      username: session.username,
      expiresAt: session.expiresAt,
    });
  });

  // Logout / Lock
  router.post('/auth/logout', (req: Request, res: Response) => {
    const token = extractBearerToken(req);
    if (token) destroySession(token);
    res.json({ ok: true });
  });

  // All routes below require an active clinician session
  router.use(requireAuth);

  // Change password (keeps clinician signed in with a rotated token)
  router.post('/auth/change-password', (req: AuthenticatedRequest, res: Response) => {
    const currentPassword =
      typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const newPassword =
      typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
    const confirmPassword =
      typeof req.body?.confirmPassword === 'string' ? req.body.confirmPassword : '';

    if (newPassword !== confirmPassword) {
      res.status(400).json({ error: 'New password and confirmation do not match.' });
      return;
    }

    const result = changeClinicianPassword(
      currentPassword,
      newPassword,
      req.session!.username
    );
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }

    const rotated = rotateSession(req.session!.token);
    res.json({
      ok: true,
      token: rotated?.token || req.session!.token,
      expiresAt: rotated?.expiresAt || req.session!.expiresAt,
      message: 'Password changed. You remain signed in on this device.',
    });
  });

  // Bootstrap all clinical workspace data
  router.get('/bootstrap', (_req: AuthenticatedRequest, res: Response) => {
    res.json({
      profile: loadPracticeProfile(),
      clients: listClients(),
      notes: listNotes(),
      snippets: listSnippets(),
      systemInfo: {
        icdVersion: ICD_VERSION,
        storageMode: getStorageMode(),
        envPasswordManaged: isEnvPasswordConfigured(),
      },
    });
  });

  // Practice profile
  router.put('/profile', (req: AuthenticatedRequest, res: Response) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const palette = asStr(body.palette, 30) as Palette;
    const defaultFormat = asStr(body.default_note_format, 30) as NoteFormat;

    if (!VALID_PALETTES.has(palette)) {
      res.status(400).json({ error: 'Invalid palette selected.' });
      return;
    }
    if (!VALID_FORMATS.has(defaultFormat)) {
      res.status(400).json({ error: 'Invalid default note format.' });
      return;
    }

    const updated = updatePracticeProfile({
      palette,
      default_note_format: defaultFormat,
      practice_name: asStr(body.practice_name, 200),
      address: asRawStr(body.address, 500).trim(),
      phone: asStr(body.phone, 60),
      email: asStr(body.email, 200),
      fax: asStr(body.fax, 60),
      clinician_name: asStr(body.clinician_name, 200),
      credentials: asStr(body.credentials, 100),
      license_number: asStr(body.license_number, 100),
      npi: asStr(body.npi, 40),
    });
    res.json({ profile: updated });
  });

  // Clients
  router.get('/clients', (_req: AuthenticatedRequest, res: Response) => {
    res.json({ clients: listClients() });
  });

  router.post('/clients', (req: AuthenticatedRequest, res: Response) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const recordName = asStr(body.record_name, 220);
    if (!recordName) {
      res.status(400).json({ error: 'Client name is required.' });
      return;
    }
    const pronouns = asStr(body.pronouns, 40) as PronounChoice;
    if (!VALID_PRONOUNS.has(pronouns)) {
      res.status(400).json({ error: 'Invalid pronouns option.' });
      return;
    }

    const client = createClient({
      record_name: recordName,
      preferred_name: asStr(body.preferred_name, 80),
      date_of_birth: asStr(body.date_of_birth, 20),
      pronouns,
      diagnosis_code: asStr(body.diagnosis_code, 30).toUpperCase(),
      diagnosis_description: asStr(body.diagnosis_description, 300),
      active: true,
    });
    res.status(201).json({ client });
  });

  router.put('/clients/:id', (req: AuthenticatedRequest, res: Response) => {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid client ID.' });
      return;
    }
    const body = (req.body || {}) as Record<string, unknown>;
    const recordName = asStr(body.record_name, 220);
    if (!recordName) {
      res.status(400).json({ error: 'Client name is required.' });
      return;
    }
    const pronouns = asStr(body.pronouns, 40) as PronounChoice;
    if (!VALID_PRONOUNS.has(pronouns)) {
      res.status(400).json({ error: 'Invalid pronouns option.' });
      return;
    }

    const client = updateClient(id, {
      record_name: recordName,
      preferred_name: asStr(body.preferred_name, 80),
      date_of_birth: asStr(body.date_of_birth, 20),
      pronouns,
      diagnosis_code: asStr(body.diagnosis_code, 30).toUpperCase(),
      diagnosis_description: asStr(body.diagnosis_description, 300),
      active: body.active !== false,
    });
    if (!client) {
      res.status(404).json({ error: 'Client not found.' });
      return;
    }
    res.json({ client });
  });

  router.post('/clients/:id/delete-token', (req: AuthenticatedRequest, res: Response) => {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid client ID.' });
      return;
    }
    const client = getClientById(id);
    if (!client) {
      res.status(404).json({ error: 'Client not found.' });
      return;
    }
    const noteCount = countNotesForClient(id);
    if (noteCount > 0) {
      res.status(409).json({
        error: `This client has ${noteCount} session note${noteCount === 1 ? '' : 's'} and cannot be deleted until those notes are handled.`,
        noteCount,
      });
      return;
    }
    const deleteToken = issueDeleteToken(req.session!, `delete_client_${id}`);
    res.json({ deleteToken, noteCount: 0 });
  });

  router.delete('/clients/:id', (req: AuthenticatedRequest, res: Response) => {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid client ID.' });
      return;
    }
    const client = getClientById(id);
    if (!client) {
      res.status(404).json({ error: 'Client not found.' });
      return;
    }
    const noteCount = countNotesForClient(id);
    if (noteCount > 0) {
      res.status(409).json({
        error: 'This client still has session notes and cannot be deleted.',
      });
      return;
    }
    const token = asStr(req.body?.token, 128);
    const confirmation = asStr(req.body?.confirmation, 30);
    if (
      confirmation !== 'confirmed' ||
      !consumeDeleteToken(req.session!, `delete_client_${id}`, token)
    ) {
      res.status(400).json({
        error: 'Deletion was not confirmed or confirmation expired. The client was not deleted.',
      });
      return;
    }
    deleteClientById(id);
    res.json({ ok: true });
  });

  router.post('/clients/seed-sample', (_req: AuthenticatedRequest, res: Response) => {
    const result = seedSampleClients();
    res.json({
      ...result,
      clients: listClients(),
    });
  });

  // Notes
  router.get('/notes', (_req: AuthenticatedRequest, res: Response) => {
    res.json({ notes: listNotes() });
  });

  router.post('/notes', (req: AuthenticatedRequest, res: Response) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const clientId = parsePositiveInt(body.client_id);
    if (!clientId) {
      res.status(400).json({ error: 'Please select a client.' });
      return;
    }
    const client = getClientById(clientId);
    if (!client) {
      res.status(404).json({ error: 'Selected client was not found.' });
      return;
    }
    if (!client.active) {
      res.status(400).json({ error: 'Archived clients cannot start a new session note.' });
      return;
    }

    const noteFormat = asStr(body.note_format, 30) as NoteFormat;
    if (!VALID_FORMATS.has(noteFormat)) {
      res.status(400).json({ error: 'Invalid note format.' });
      return;
    }
    const modality = asStr(body.modality, 30) as ModalityChoice;
    if (!VALID_MODALITIES.has(modality)) {
      res.status(400).json({ error: 'Invalid modality.' });
      return;
    }
    const serviceType = asStr(body.service_type, 30) as ServiceTypeChoice;
    if (!VALID_SERVICES.has(serviceType)) {
      res.status(400).json({ error: 'Invalid service type.' });
      return;
    }

    const serviceDate = asStr(body.service_date, 20);
    const startTime = asStr(body.start_time, 10);
    const durationMinutes = Number(body.duration_minutes);
    const computedEnd = computeEndTime(startTime, durationMinutes);
    if (!serviceDate || !computedEnd) {
      res.status(400).json({ error: 'Valid service date, start time, and duration (1–1439 min) are required.' });
      return;
    }

    const diagnosisCode = asStr(body.diagnosis_code, 30).toUpperCase();
    if (!diagnosisCode) {
      res.status(400).json({ error: 'Select or enter a primary diagnosis code.' });
      return;
    }

    const structuredData = noteFormat === 'structured' ? sanitizeStructured(body.structured_data) : {};
    if (noteFormat === 'structured') {
      if (structuredData.diagnosis_change === 'Changed' && !structuredData.diagnosis_rationale?.trim()) {
        res.status(400).json({ error: 'Describe the diagnosis change and its rationale.' });
        return;
      }
      if (structuredData.plan_change === 'Changed' && !structuredData.plan_rationale?.trim()) {
        res.status(400).json({ error: 'Describe the treatment plan change and its rationale.' });
        return;
      }
    }

    const note = createNote({
      client_id: clientId,
      note_format: noteFormat,
      service_date: serviceDate,
      start_time: startTime,
      end_time: computedEnd,
      modality,
      service_type: serviceType,
      diagnosis_code: diagnosisCode,
      diagnosis_description: asStr(body.diagnosis_description, 300),
      additional_diagnosis_code: asStr(body.additional_diagnosis_code, 30).toUpperCase(),
      additional_diagnosis_description: asStr(body.additional_diagnosis_description, 300),
      subjective: asRawStr(body.subjective, 20000),
      objective: asRawStr(body.objective, 20000),
      assessment: asRawStr(body.assessment, 20000),
      plan: asRawStr(body.plan, 20000),
      treatment_progress: asRawStr(body.treatment_progress, 20000),
      risk_assessment: asRawStr(body.risk_assessment, 20000),
      structured_data: structuredData,
    });
    res.status(201).json({ note });
  });

  router.put('/notes/:id', (req: AuthenticatedRequest, res: Response) => {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid note ID.' });
      return;
    }
    const existing = getNoteById(id);
    if (!existing) {
      res.status(404).json({ error: 'Note not found.' });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const clientId = parsePositiveInt(body.client_id);
    if (!clientId) {
      res.status(400).json({ error: 'Please select a client.' });
      return;
    }
    const client = getClientById(clientId);
    if (!client) {
      res.status(404).json({ error: 'Selected client was not found.' });
      return;
    }
    if (!client.active && String(clientId) !== existing.client_id) {
      res.status(400).json({ error: 'Cannot reassign a note to an archived client.' });
      return;
    }

    const modality = asStr(body.modality, 30) as ModalityChoice;
    if (!VALID_MODALITIES.has(modality)) {
      res.status(400).json({ error: 'Invalid modality.' });
      return;
    }
    const serviceType = asStr(body.service_type, 30) as ServiceTypeChoice;
    if (!VALID_SERVICES.has(serviceType)) {
      res.status(400).json({ error: 'Invalid service type.' });
      return;
    }

    const serviceDate = asStr(body.service_date, 20);
    const startTime = asStr(body.start_time, 10);
    const durationMinutes = Number(body.duration_minutes);
    const computedEnd = computeEndTime(startTime, durationMinutes);
    if (!serviceDate || !computedEnd) {
      res.status(400).json({ error: 'Valid service date, start time, and duration (1–1439 min) are required.' });
      return;
    }

    const diagnosisCode = asStr(body.diagnosis_code, 30).toUpperCase();
    if (!diagnosisCode) {
      res.status(400).json({ error: 'Select or enter a primary diagnosis code.' });
      return;
    }

    const structuredData =
      existing.note_format === 'structured' ? sanitizeStructured(body.structured_data) : {};
    if (existing.note_format === 'structured') {
      if (structuredData.diagnosis_change === 'Changed' && !structuredData.diagnosis_rationale?.trim()) {
        res.status(400).json({ error: 'Describe the diagnosis change and its rationale.' });
        return;
      }
      if (structuredData.plan_change === 'Changed' && !structuredData.plan_rationale?.trim()) {
        res.status(400).json({ error: 'Describe the treatment plan change and its rationale.' });
        return;
      }
    }

    const note = updateNote(id, {
      client_id: clientId,
      note_format: existing.note_format,
      service_date: serviceDate,
      start_time: startTime,
      end_time: computedEnd,
      modality,
      service_type: serviceType,
      diagnosis_code: diagnosisCode,
      diagnosis_description: asStr(body.diagnosis_description, 300),
      additional_diagnosis_code: asStr(body.additional_diagnosis_code, 30).toUpperCase(),
      additional_diagnosis_description: asStr(body.additional_diagnosis_description, 300),
      subjective: asRawStr(body.subjective, 20000),
      objective: asRawStr(body.objective, 20000),
      assessment: asRawStr(body.assessment, 20000),
      plan: asRawStr(body.plan, 20000),
      treatment_progress: asRawStr(body.treatment_progress, 20000),
      risk_assessment: asRawStr(body.risk_assessment, 20000),
      structured_data: structuredData,
    });
    res.json({ note });
  });

  // Two-step print & delete flow (Step 1: mark printed & issue single-use deletion token)
  router.post('/notes/:id/print-confirmed', (req: AuthenticatedRequest, res: Response) => {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid note ID.' });
      return;
    }
    const note = markNotePrinted(id);
    if (!note) {
      res.status(404).json({ error: 'Note not found.' });
      return;
    }
    const deleteToken = issueDeleteToken(req.session!, `delete_note_${id}`);
    res.json({ note, deleteToken });
  });

  // Two-step print & delete flow (Step 2: verify single-use token + confirmation before permanent delete)
  router.delete('/notes/:id', (req: AuthenticatedRequest, res: Response) => {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid note ID.' });
      return;
    }
    const existing = getNoteById(id);
    if (!existing) {
      res.status(404).json({ error: 'Note not found.' });
      return;
    }
    const token = asStr(req.body?.token, 128);
    const confirmation = asStr(req.body?.confirmation, 30);
    if (
      confirmation !== 'confirmed' ||
      !consumeDeleteToken(req.session!, `delete_note_${id}`, token)
    ) {
      res.status(400).json({
        error: 'Deletion confirmation expired or invalid. The note was not deleted.',
      });
      return;
    }
    deleteNoteById(id);
    res.json({ ok: true });
  });

  // Snippets
  router.get('/snippets', (_req: AuthenticatedRequest, res: Response) => {
    res.json({ snippets: listSnippets() });
  });

  router.post('/snippets', (req: AuthenticatedRequest, res: Response) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const section = asStr(body.section, 2) as SectionCode;
    const label = asStr(body.label, 100);
    const content = asStr(body.content, 4000);
    const sortOrder = Number.isFinite(Number(body.sort_order))
      ? Math.max(0, Math.floor(Number(body.sort_order)))
      : 0;

    if (!VALID_SECTIONS.has(section)) {
      res.status(400).json({ error: 'Invalid SOAP section.' });
      return;
    }
    if (!label || !content) {
      res.status(400).json({ error: 'Label and content are required.' });
      return;
    }

    const snippet = createSnippet({
      section,
      label,
      content,
      active: body.active !== false,
      sort_order: sortOrder,
    });
    res.status(201).json({ snippet });
  });

  router.put('/snippets/:id', (req: AuthenticatedRequest, res: Response) => {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid snippet ID.' });
      return;
    }
    const body = (req.body || {}) as Record<string, unknown>;
    const section = asStr(body.section, 2) as SectionCode;
    const label = asStr(body.label, 100);
    const content = asStr(body.content, 4000);
    const sortOrder = Number.isFinite(Number(body.sort_order))
      ? Math.max(0, Math.floor(Number(body.sort_order)))
      : 0;

    if (!VALID_SECTIONS.has(section)) {
      res.status(400).json({ error: 'Invalid SOAP section.' });
      return;
    }
    if (!label || !content) {
      res.status(400).json({ error: 'Label and content are required.' });
      return;
    }

    const snippet = updateSnippet(id, {
      section,
      label,
      content,
      active: body.active !== false,
      sort_order: sortOrder,
    });
    if (!snippet) {
      res.status(404).json({ error: 'Snippet not found.' });
      return;
    }
    res.json({ snippet });
  });

  router.delete('/snippets/:id', (req: AuthenticatedRequest, res: Response) => {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid snippet ID.' });
      return;
    }
    const deleted = deleteSnippetById(id);
    if (!deleted) {
      res.status(404).json({ error: 'Snippet not found.' });
      return;
    }
    res.json({ ok: true });
  });

  router.post('/snippets/reset', (_req: AuthenticatedRequest, res: Response) => {
    const snippets = resetStarterSnippets();
    res.json({ snippets });
  });

  return router;
}
