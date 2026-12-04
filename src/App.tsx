import React, { useState, useEffect, useCallback, useRef } from 'react';
import type {
  Client,
  ProgressNote,
  Snippet,
  PracticeProfile,
  Theme,
} from './types';
import {
  api,
  ApiError,
  applyTheme,
  getSavedTheme,
  setAuthToken,
  setUnauthorizedHandler,
  type AuthStatus,
  type SystemInfo,
} from './services/api';
import { Header } from './components/Header';
import { Login } from './components/Login';
import { Dashboard } from './components/Dashboard';
import { ClientList } from './components/ClientList';
import { ClientForm } from './components/ClientForm';
import { ClientDelete } from './components/ClientDelete';
import { NoteEditor } from './components/NoteEditor';
import { NotePreview } from './components/NotePreview';
import { SnippetList } from './components/SnippetList';
import { SnippetForm } from './components/SnippetForm';
import { AdminSettings } from './components/AdminSettings';

const DEFAULT_PROFILE: PracticeProfile = {
  default_note_format: 'structured',
  palette: 'default',
  practice_name: '',
  address: '',
  phone: '',
  email: '',
  fax: '',
  clinician_name: '',
  credentials: '',
  license_number: '',
  npi: '',
};

const DEFAULT_SYSTEM_INFO: SystemInfo = {
  icdVersion: 'FY2026 ICD-10-CM (effective April 1–September 30, 2026)',
  storageMode: 'ephemeral-memory',
  envPasswordManaged: false,
};

export default function App() {
  const [authStatus, setAuthStatus] = useState<AuthStatus | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [loadingWorkspace, setLoadingWorkspace] = useState(true);

  const [theme, setTheme] = useState<Theme>(() => getSavedTheme());
  const [practiceProfile, setPracticeProfile] =
    useState<PracticeProfile>(DEFAULT_PROFILE);
  const [systemInfo, setSystemInfo] = useState<SystemInfo>(DEFAULT_SYSTEM_INFO);
  const [clients, setClients] = useState<Client[]>([]);
  const [notes, setNotes] = useState<ProgressNote[]>([]);
  const [snippets, setSnippets] = useState<Snippet[]>([]);

  const [currentView, setCurrentView] = useState<string>('dashboard');
  const [viewParams, setViewParams] = useState<Record<string, string>>({});
  const [flashMessage, setFlashMessage] = useState<{
    text: string;
    type?: 'success' | 'error';
  } | null>(null);

  const lastActivityRef = useRef<number>(Date.now());

  const showFlash = useCallback(
    (text: string, type: 'success' | 'error' = 'success') => {
      setFlashMessage({ text, type });
    },
    []
  );

  // Clear clinical data from React memory when locked
  const clearClinicalState = useCallback(() => {
    setClients([]);
    setNotes([]);
    setSnippets([]);
    setPracticeProfile(DEFAULT_PROFILE);
    setCurrentView('dashboard');
    setViewParams({});
    document.documentElement.dataset.palette = 'default';
  }, []);

  const refreshAuthStatus = useCallback(async () => {
    try {
      const status = await api.getAuthStatus();
      setAuthStatus(status);
    } catch {
      setAuthStatus({
        initialized: true,
        authenticated: false,
        defaultUsername: 'clinician',
        envPasswordManaged: false,
        sessionTimeoutMs: 15 * 60 * 1000,
      });
    } finally {
      setLoadingWorkspace(false);
    }
  }, []);

  const loadWorkspaceData = useCallback(async () => {
    const data = await api.bootstrap();
    setPracticeProfile(data.profile);
    setClients(data.clients);
    setNotes(data.notes);
    setSnippets(data.snippets);
    setSystemInfo(data.systemInfo);
    document.documentElement.dataset.palette = data.profile.palette || 'default';
  }, []);

  // Register global 401 handler
  useEffect(() => {
    setUnauthorizedHandler(() => {
      setIsAuthenticated(false);
      clearClinicalState();
      refreshAuthStatus();
      showFlash('Your session locked due to inactivity.', 'error');
    });
    return () => setUnauthorizedHandler(null);
  }, [clearClinicalState, refreshAuthStatus, showFlash]);

  // Initial auth status check
  useEffect(() => {
    refreshAuthStatus();
  }, [refreshAuthStatus]);

  // Sync per-browser theme
  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  // Sync practice palette (unauthenticated login page always uses default palette)
  useEffect(() => {
    document.documentElement.dataset.palette = isAuthenticated
      ? practiceProfile.palette || 'default'
      : 'default';
  }, [isAuthenticated, practiceProfile.palette]);

  // Flash message auto-clear
  useEffect(() => {
    if (flashMessage) {
      const timer = setTimeout(() => setFlashMessage(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [flashMessage]);

  const handleLock = useCallback(async () => {
    try {
      await api.logout();
    } catch {
      // ignore network failure on lock
    }
    setAuthToken(null);
    setIsAuthenticated(false);
    clearClinicalState();
    await refreshAuthStatus();
  }, [clearClinicalState, refreshAuthStatus]);

  // Client-side 15-minute idle mirror of server session expiration
  useEffect(() => {
    if (!isAuthenticated) return;

    const timeoutMs = authStatus?.sessionTimeoutMs || 15 * 60 * 1000;
    const touch = () => {
      lastActivityRef.current = Date.now();
    };
    touch();

    window.addEventListener('mousemove', touch);
    window.addEventListener('keydown', touch);
    window.addEventListener('click', touch);

    const interval = setInterval(() => {
      if (Date.now() - lastActivityRef.current >= timeoutMs) {
        handleLock();
        showFlash('Your session locked automatically after 15 minutes of inactivity.', 'error');
      }
    }, 15_000);

    return () => {
      window.removeEventListener('mousemove', touch);
      window.removeEventListener('keydown', touch);
      window.removeEventListener('click', touch);
      clearInterval(interval);
    };
  }, [isAuthenticated, authStatus?.sessionTimeoutMs, handleLock, showFlash]);

  const handleAuthenticated = async (token: string, username: string) => {
    setAuthToken(token);
    setLoadingWorkspace(true);
    try {
      await loadWorkspaceData();
      setIsAuthenticated(true);
      setAuthStatus((prev) =>
        prev
          ? { ...prev, initialized: true, authenticated: true, username }
          : {
              initialized: true,
              authenticated: true,
              username,
              defaultUsername: username,
              envPasswordManaged: false,
              sessionTimeoutMs: 15 * 60 * 1000,
            }
      );
      lastActivityRef.current = Date.now();
    } catch (err) {
      setAuthToken(null);
      setIsAuthenticated(false);
      showFlash(
        err instanceof ApiError ? err.message : 'Failed to load workspace.',
        'error'
      );
    } finally {
      setLoadingWorkspace(false);
    }
  };

  const handleNavigate = useCallback(
    (view: string, params: Record<string, string> = {}) => {
      setCurrentView(view);
      setViewParams(params);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    []
  );

  const handleThemeChange = (newTheme: Theme) => {
    setTheme(newTheme);
    applyTheme(newTheme);
  };

  // Client operations
  const handleSaveClient = async (clientData: Partial<Client>) => {
    try {
      if (clientData.id) {
        const res = await api.updateClient(clientData.id, clientData);
        setClients((prev) =>
          prev.map((c) => (c.id === res.client.id ? res.client : c))
        );
      } else {
        const res = await api.createClient(clientData);
        setClients((prev) => [...prev, res.client]);
      }
      showFlash('Client saved.');
      handleNavigate('clients');
    } catch (err) {
      showFlash(
        err instanceof ApiError ? err.message : 'Could not save client.',
        'error'
      );
    }
  };

  const handleDeleteClient = (clientId: string) => {
    setClients((prev) => prev.filter((c) => c.id !== clientId));
    showFlash('The client was permanently deleted.');
    handleNavigate('clients');
  };

  // Note operations
  const handleSaveNote = async (
    noteData: Partial<ProgressNote> & { client_id: string }
  ) => {
    try {
      if (noteData.id) {
        const res = await api.updateNote(noteData.id, noteData);
        setNotes((prev) =>
          prev.map((n) => (n.id === res.note.id ? res.note : n))
        );
        showFlash('Draft saved.');
        handleNavigate('note-preview', { noteId: res.note.id });
      } else {
        const res = await api.createNote(noteData);
        setNotes((prev) => [res.note, ...prev]);
        showFlash('Draft saved.');
        handleNavigate('note-preview', { noteId: res.note.id });
      }
    } catch (err) {
      showFlash(
        err instanceof ApiError ? err.message : 'Could not save note.',
        'error'
      );
    }
  };

  const handleNoteUpdated = (updated: ProgressNote) => {
    setNotes((prev) => prev.map((n) => (n.id === updated.id ? updated : n)));
  };

  const handleDeleteNote = (noteId: string) => {
    setNotes((prev) => prev.filter((n) => n.id !== noteId));
    showFlash('The electronic working copy was permanently deleted.');
    handleNavigate('dashboard');
  };

  // Snippet operations
  const handleSaveSnippet = async (snippetData: Partial<Snippet>) => {
    try {
      if (snippetData.id) {
        const res = await api.updateSnippet(snippetData.id, snippetData);
        setSnippets((prev) =>
          prev.map((s) => (s.id === res.snippet.id ? res.snippet : s))
        );
      } else {
        const res = await api.createSnippet(snippetData);
        setSnippets((prev) => [...prev, res.snippet]);
      }
      showFlash('Snippet saved.');
      handleNavigate('snippets');
    } catch (err) {
      showFlash(
        err instanceof ApiError ? err.message : 'Could not save snippet.',
        'error'
      );
    }
  };

  const handleDeleteSnippet = async (snippetId: string) => {
    try {
      await api.deleteSnippet(snippetId);
      setSnippets((prev) => prev.filter((s) => s.id !== snippetId));
      showFlash('Snippet deleted.');
      handleNavigate('snippets');
    } catch (err) {
      showFlash(
        err instanceof ApiError ? err.message : 'Could not delete snippet.',
        'error'
      );
    }
  };

  // Practice profile operations
  const handleSaveProfile = async (newProfile: PracticeProfile) => {
    const res = await api.saveProfile(newProfile);
    setPracticeProfile(res.profile);
    showFlash('Practice settings saved.');
  };

  const renderContent = () => {
    if (loadingWorkspace || !authStatus) {
      return (
        <section className="auth-card">
          <p className="eyebrow">SessionScribe</p>
          <h1>Loading workspace…</h1>
        </section>
      );
    }

    if (!isAuthenticated) {
      return (
        <Login
          authStatus={authStatus}
          onAuthenticated={handleAuthenticated}
        />
      );
    }

    switch (currentView) {
      case 'dashboard':
        return (
          <Dashboard
            clients={clients}
            drafts={notes.filter((n) => n.status === 'draft')}
            onNavigate={handleNavigate}
          />
        );

      case 'clients':
        return <ClientList clients={clients} onNavigate={handleNavigate} />;

      case 'client-new':
        return (
          <ClientForm
            onSave={handleSaveClient}
            onCancel={() => handleNavigate('clients')}
          />
        );

      case 'client-edit': {
        const client = clients.find((c) => c.id === viewParams.clientId);
        if (!client) {
          return (
            <div className="card">
              <p className="error">Client not found.</p>
              <button
                className="button secondary"
                onClick={() => handleNavigate('clients')}
              >
                Return to clients
              </button>
            </div>
          );
        }
        return (
          <ClientForm
            initialClient={client}
            onSave={handleSaveClient}
            onCancel={() => handleNavigate('clients')}
          />
        );
      }

      case 'client-delete': {
        const client = clients.find((c) => c.id === viewParams.clientId);
        if (!client) {
          return (
            <div className="card">
              <p className="error">Client not found.</p>
              <button
                className="button secondary"
                onClick={() => handleNavigate('clients')}
              >
                Return to clients
              </button>
            </div>
          );
        }
        return (
          <ClientDelete
            client={client}
            notes={notes}
            onConfirmDelete={handleDeleteClient}
            onCancel={() => handleNavigate('clients')}
          />
        );
      }

      case 'note-new':
        return (
          <NoteEditor
            clients={clients.filter((c) => c.active)}
            snippets={snippets}
            defaultFormat={practiceProfile.default_note_format}
            preselectedClientId={viewParams.clientId}
            onSave={handleSaveNote}
            onCancel={() => handleNavigate('dashboard')}
          />
        );

      case 'note-edit': {
        const note = notes.find((n) => n.id === viewParams.noteId);
        if (!note) {
          return (
            <div className="card">
              <p className="error">Note not found.</p>
              <button
                className="button secondary"
                onClick={() => handleNavigate('dashboard')}
              >
                Return to home
              </button>
            </div>
          );
        }
        const editableClients = clients.filter(
          (c) => c.active || c.id === note.client_id
        );
        return (
          <NoteEditor
            initialNote={note}
            clients={editableClients}
            snippets={snippets}
            defaultFormat={note.note_format}
            onSave={handleSaveNote}
            onCancel={() => handleNavigate('note-preview', { noteId: note.id })}
          />
        );
      }

      case 'note-preview': {
        const note = notes.find((n) => n.id === viewParams.noteId);
        if (!note) {
          return (
            <div className="card">
              <p className="error">Note not found.</p>
              <button
                className="button secondary"
                onClick={() => handleNavigate('dashboard')}
              >
                Return to home
              </button>
            </div>
          );
        }
        const client = clients.find((c) => c.id === note.client_id) || {
          id: 'unknown',
          client_code: 'UNKNOWN',
          record_name: 'Unknown client',
          preferred_name: '',
          date_of_birth: '',
          pronouns: '',
          diagnosis_code: note.diagnosis_code,
          diagnosis_description: note.diagnosis_description,
          active: false,
          created_at: '',
        };
        return (
          <NotePreview
            note={note}
            client={client}
            practiceProfile={practiceProfile}
            onEdit={() => handleNavigate('note-edit', { noteId: note.id })}
            onNoteUpdated={handleNoteUpdated}
            onDeleteConfirmed={() => handleDeleteNote(note.id)}
          />
        );
      }

      case 'snippets':
        return <SnippetList snippets={snippets} onNavigate={handleNavigate} />;

      case 'snippet-new':
        return (
          <SnippetForm
            onSave={handleSaveSnippet}
            onCancel={() => handleNavigate('snippets')}
          />
        );

      case 'snippet-edit': {
        const snippet = snippets.find((s) => s.id === viewParams.snippetId);
        if (!snippet) {
          return (
            <div className="card">
              <p className="error">Snippet not found.</p>
              <button
                className="button secondary"
                onClick={() => handleNavigate('snippets')}
              >
                Return to snippets
              </button>
            </div>
          );
        }
        return (
          <SnippetForm
            initialSnippet={snippet}
            onSave={handleSaveSnippet}
            onCancel={() => handleNavigate('snippets')}
            onDelete={handleDeleteSnippet}
          />
        );
      }

      case 'settings':
        return (
          <AdminSettings
            profile={practiceProfile}
            systemInfo={systemInfo}
            onSaveProfile={handleSaveProfile}
            onRefreshData={loadWorkspaceData}
          />
        );

      default:
        return (
          <Dashboard
            clients={clients}
            drafts={notes.filter((n) => n.status === 'draft')}
            onNavigate={handleNavigate}
          />
        );
    }
  };

  const mainClass = currentView === 'note-preview' ? 'print-container' : '';

  return (
    <>
      <Header
        currentView={currentView}
        onNavigate={handleNavigate}
        theme={theme}
        onThemeChange={handleThemeChange}
        onLock={handleLock}
        isAuthenticated={isAuthenticated}
      />

      <main className={`container ${mainClass}`}>
        {flashMessage && (
          <div
            className={`message ${
              flashMessage.type === 'error' ? 'error' : ''
            }`}
          >
            {flashMessage.text}
          </div>
        )}
        {renderContent()}
      </main>
    </>
  );
}
