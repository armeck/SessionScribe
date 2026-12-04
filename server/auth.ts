import type { Request, Response, NextFunction } from 'express';
import {
  generateOpaqueToken,
  hashPassword,
  timingSafeEqualString,
  verifyPassword,
} from './crypto.ts';
import { getClinicianAuth, saveClinicianAuth } from './db.ts';

export const SESSION_TTL_MS = 15 * 60 * 1000; // 15-minute rolling idle expiration
const DELETE_TOKEN_TTL_MS = 10 * 60 * 1000;

export interface SessionRecord {
  token: string;
  username: string;
  expiresAt: number;
  deleteTokens: Map<string, { token: string; expiresAt: number }>;
}

const sessions = new Map<string, SessionRecord>();

// Periodically purge expired sessions
setInterval(() => {
  const now = Date.now();
  for (const [token, session] of sessions.entries()) {
    if (session.expiresAt <= now) {
      sessions.delete(token);
    }
  }
}, 60_000).unref();

export function getConfiguredEnvUsername(): string {
  return (process.env.SESSION_SCRIBE_USERNAME || 'clinician').trim() || 'clinician';
}

export function getConfiguredEnvPassword(): string {
  const raw = (process.env.SESSION_SCRIBE_PASSWORD || '').trim();
  if (!raw || raw === 'replace-with-a-long-unique-password') {
    return '';
  }
  return raw;
}

export function isEnvPasswordConfigured(): boolean {
  return Boolean(getConfiguredEnvPassword());
}

export function isAuthInitialized(): boolean {
  if (isEnvPasswordConfigured()) return true;
  return Boolean(getClinicianAuth());
}

export function claimInitialAdminPassword(usernameInput: string, password: string): {
  ok: boolean;
  error?: string;
} {
  if (isAuthInitialized()) {
    return { ok: false, error: 'Clinician account is already configured.' };
  }
  const username = usernameInput.trim() || getConfiguredEnvUsername();
  if (password.length < 12) {
    return { ok: false, error: 'Password must be at least 12 characters long.' };
  }
  saveClinicianAuth(username, hashPassword(password));
  return { ok: true };
}

export function authenticateClinician(usernameInput: string, password: string): {
  ok: boolean;
  username?: string;
} {
  const username = usernameInput.trim();
  const envPass = getConfiguredEnvPassword();
  const envUser = getConfiguredEnvUsername();

  // Configured env passcode always overrides any claimed fallback hash
  if (envPass) {
    const userMatches = timingSafeEqualString(username, envUser);
    const passMatches = timingSafeEqualString(password, envPass);
    if (userMatches && passMatches) {
      return { ok: true, username: envUser };
    }
    return { ok: false };
  }

  const stored = getClinicianAuth();
  if (!stored) {
    return { ok: false };
  }
  const userMatches = timingSafeEqualString(username, stored.username);
  const passMatches = verifyPassword(password, stored.password_hash);
  if (userMatches && passMatches) {
    return { ok: true, username: stored.username };
  }
  return { ok: false };
}

export function changeClinicianPassword(
  currentPassword: string,
  newPassword: string,
  username: string
): { ok: boolean; error?: string } {
  if (isEnvPasswordConfigured()) {
    return {
      ok: false,
      error:
        'Password is managed by the SESSION_SCRIBE_PASSWORD environment variable. Update it in your environment configuration.',
    };
  }
  const stored = getClinicianAuth();
  if (!stored || !verifyPassword(currentPassword, stored.password_hash)) {
    return { ok: false, error: 'Current password was not accepted.' };
  }
  if (newPassword.length < 12) {
    return { ok: false, error: 'New password must be at least 12 characters long.' };
  }
  saveClinicianAuth(username || stored.username, hashPassword(newPassword));
  return { ok: true };
}

export function createSession(username: string): SessionRecord {
  const token = generateOpaqueToken(32);
  const record: SessionRecord = {
    token,
    username,
    expiresAt: Date.now() + SESSION_TTL_MS,
    deleteTokens: new Map(),
  };
  sessions.set(token, record);
  return record;
}

export function rotateSession(oldToken: string): SessionRecord | null {
  const existing = sessions.get(oldToken);
  if (!existing) return null;
  sessions.delete(oldToken);
  const next = createSession(existing.username);
  return next;
}

export function destroySession(token: string): void {
  sessions.delete(token);
}

export function extractBearerToken(req: Request): string {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return '';
  return header.slice(7).trim();
}

export function getActiveSession(req: Request): SessionRecord | null {
  const token = extractBearerToken(req);
  if (!token) return null;
  const session = sessions.get(token);
  if (!session) return null;
  if (session.expiresAt <= Date.now()) {
    sessions.delete(token);
    return null;
  }
  // Rolling 15-minute idle expiration
  session.expiresAt = Date.now() + SESSION_TTL_MS;
  return session;
}

export function issueDeleteToken(session: SessionRecord, scopeKey: string): string {
  const token = generateOpaqueToken(24);
  session.deleteTokens.set(scopeKey, {
    token,
    expiresAt: Date.now() + DELETE_TOKEN_TTL_MS,
  });
  return token;
}

export function consumeDeleteToken(
  session: SessionRecord,
  scopeKey: string,
  providedToken: string
): boolean {
  const entry = session.deleteTokens.get(scopeKey);
  if (!entry) return false;
  if (entry.expiresAt <= Date.now()) {
    session.deleteTokens.delete(scopeKey);
    return false;
  }
  if (!providedToken || !timingSafeEqualString(providedToken, entry.token)) {
    return false;
  }
  session.deleteTokens.delete(scopeKey);
  return true;
}

export interface AuthenticatedRequest extends Request {
  session?: SessionRecord;
}

export function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const session = getActiveSession(req);
  if (!session) {
    res.status(401).json({ error: 'Authentication required. Your session may have locked due to inactivity.' });
    return;
  }
  req.session = session;
  next();
}
