import type {
  Client,
  PracticeProfile,
  ProgressNote,
  Snippet,
  Theme,
} from '../types';

const THEME_STORAGE_KEY = 'sessionscribe-theme';

// Opaque session token held strictly in JS memory (never localStorage/sessionStorage)
let authToken: string | null = null;
let onUnauthorizedHandler: (() => void) | null = null;

export interface AuthStatus {
  initialized: boolean;
  authenticated: boolean;
  username?: string;
  defaultUsername: string;
  envPasswordManaged: boolean;
  sessionTimeoutMs: number;
}

export interface SystemInfo {
  icdVersion: string;
  storageMode: 'encrypted-sqlite' | 'ephemeral-memory';
  envPasswordManaged: boolean;
}

export interface BootstrapPayload {
  profile: PracticeProfile;
  clients: Client[];
  notes: ProgressNote[];
  snippets: Snippet[];
  systemInfo: SystemInfo;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export function setAuthToken(token: string | null): void {
  authToken = token;
}

export function getAuthToken(): string | null {
  return authToken;
}

export function setUnauthorizedHandler(handler: (() => void) | null): void {
  onUnauthorizedHandler = handler;
}

async function request<T>(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    skipAuthRedirect?: boolean;
  } = {}
): Promise<T> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
  };
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }

  const res = await fetch(`/api${path}`, {
    method: options.method || 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    cache: 'no-store',
  });

  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json')
    ? await res.json()
    : await res.text();

  if (!res.ok) {
    const message =
      typeof data === 'object' && data && 'error' in data
        ? String((data as { error: unknown }).error)
        : `Request failed (${res.status})`;
    if (res.status === 401 && !options.skipAuthRedirect) {
      authToken = null;
      onUnauthorizedHandler?.();
    }
    throw new ApiError(message, res.status);
  }

  return data as T;
}

export const api = {
  getAuthStatus(): Promise<AuthStatus> {
    return request<AuthStatus>('/auth/status', { skipAuthRedirect: true });
  },

  setupClinician(payload: {
    username: string;
    password: string;
    confirmPassword: string;
  }): Promise<{ token: string; username: string; expiresAt: number }> {
    return request('/auth/setup', {
      method: 'POST',
      body: payload,
      skipAuthRedirect: true,
    });
  },

  login(payload: {
    username: string;
    password: string;
  }): Promise<{ token: string; username: string; expiresAt: number }> {
    return request('/auth/login', {
      method: 'POST',
      body: payload,
      skipAuthRedirect: true,
    });
  },

  logout(): Promise<{ ok: boolean }> {
    return request('/auth/logout', { method: 'POST', skipAuthRedirect: true });
  },

  changePassword(payload: {
    currentPassword: string;
    newPassword: string;
    confirmPassword: string;
  }): Promise<{ ok: boolean; token: string; expiresAt: number; message: string }> {
    return request('/auth/change-password', {
      method: 'POST',
      body: payload,
    });
  },

  bootstrap(): Promise<BootstrapPayload> {
    return request<BootstrapPayload>('/bootstrap');
  },

  saveProfile(profile: PracticeProfile): Promise<{ profile: PracticeProfile }> {
    return request('/profile', { method: 'PUT', body: profile });
  },

  createClient(clientData: Partial<Client>): Promise<{ client: Client }> {
    return request('/clients', { method: 'POST', body: clientData });
  },

  updateClient(id: string, clientData: Partial<Client>): Promise<{ client: Client }> {
    return request(`/clients/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: clientData,
    });
  },

  requestClientDeleteToken(
    id: string
  ): Promise<{ deleteToken: string; noteCount: number }> {
    return request(`/clients/${encodeURIComponent(id)}/delete-token`, {
      method: 'POST',
    });
  },

  deleteClient(id: string, token: string): Promise<{ ok: boolean }> {
    return request(`/clients/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      body: { token, confirmation: 'confirmed' },
    });
  },

  seedSampleClients(): Promise<{
    created: number;
    skipped: number;
    clients: Client[];
  }> {
    return request('/clients/seed-sample', { method: 'POST' });
  },

  createNote(
    noteData: Partial<ProgressNote> & { client_id: string }
  ): Promise<{ note: ProgressNote }> {
    return request('/notes', { method: 'POST', body: noteData });
  },

  updateNote(
    id: string,
    noteData: Partial<ProgressNote> & { client_id: string }
  ): Promise<{ note: ProgressNote }> {
    return request(`/notes/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: noteData,
    });
  },

  confirmNotePrinted(
    id: string
  ): Promise<{ note: ProgressNote; deleteToken: string }> {
    return request(`/notes/${encodeURIComponent(id)}/print-confirmed`, {
      method: 'POST',
    });
  },

  deleteNote(id: string, token: string): Promise<{ ok: boolean }> {
    return request(`/notes/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      body: { token, confirmation: 'confirmed' },
    });
  },

  createSnippet(snippetData: Partial<Snippet>): Promise<{ snippet: Snippet }> {
    return request('/snippets', { method: 'POST', body: snippetData });
  },

  updateSnippet(
    id: string,
    snippetData: Partial<Snippet>
  ): Promise<{ snippet: Snippet }> {
    return request(`/snippets/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: snippetData,
    });
  },

  deleteSnippet(id: string): Promise<{ ok: boolean }> {
    return request(`/snippets/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  resetSnippets(): Promise<{ snippets: Snippet[] }> {
    return request('/snippets/reset', { method: 'POST' });
  },
};

// Per-browser Light/Dark/Auto display preference
export function getSavedTheme(): Theme {
  try {
    const val = localStorage.getItem(THEME_STORAGE_KEY);
    if (val === 'light' || val === 'dark' || val === 'auto') return val;
  } catch {
    // ignore
  }
  return 'auto';
}

export function applyTheme(theme: Theme): void {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // ignore
  }
  if (theme === 'auto') {
    delete document.documentElement.dataset.theme;
  } else {
    document.documentElement.dataset.theme = theme;
  }
}

// Helper for formatting client names: last, first [SAMPLE]
export function formatClientNames(client: Client): {
  lastFirst: string;
  firstLast: string;
} {
  let name = (client.record_name || client.preferred_name || '').trim();
  let suffix = '';
  if (name.endsWith('[SAMPLE]')) {
    name = name.replace('[SAMPLE]', '').trim();
    suffix = ' [SAMPLE]';
  }
  if (!name) return { lastFirst: 'Unnamed client', firstLast: 'Unnamed client' };

  let first = '';
  let last = '';
  if (name.includes(',')) {
    const parts = name.split(',');
    last = parts[0]?.trim() || '';
    first = parts[1]?.trim() || '';
  } else {
    const parts = name.split(' ');
    first = parts[0]?.trim() || '';
    last = parts.slice(1).join(' ').trim();
  }

  const lastFirst = (last && first ? `${last}, ${first}` : last || first) + suffix;
  const firstLast = (first && last ? `${first}, ${last}` : first || last) + suffix;
  return { lastFirst, firstLast };
}
