import React, { useState } from 'react';
import type { Client, ProgressNote } from '../types';
import { formatClientNames } from '../services/api';

interface DashboardProps {
  clients: Client[];
  drafts: ProgressNote[];
  onNavigate: (view: string, params?: Record<string, string>) => void;
}

export const Dashboard: React.FC<DashboardProps> = ({
  clients,
  drafts,
  onNavigate,
}) => {
  const [selectedClient, setSelectedClient] = useState('');
  const [selectedDraft, setSelectedDraft] = useState('');

  // Sort active clients by last name, first name
  const sortedClients = [...clients]
    .filter((c) => c.active)
    .sort((a, b) => {
      const nameA = formatClientNames(a).lastFirst.toLowerCase();
      const nameB = formatClientNames(b).lastFirst.toLowerCase();
      return nameA.localeCompare(nameB);
    });

  // Sort drafts by service_date desc, start_time desc
  const sortedDrafts = [...drafts].sort((a, b) => {
    const dateComp = b.service_date.localeCompare(a.service_date);
    if (dateComp !== 0) return dateComp;
    return b.start_time.localeCompare(a.start_time);
  });

  const handleStartNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedClient) {
      onNavigate('note-new', { clientId: selectedClient });
    }
  };

  const handleOpenDraft = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedDraft) {
      onNavigate('note-preview', { noteId: selectedDraft });
    }
  };

  return (
    <>
      <section className="hero">
        <div>
          <p className="eyebrow">Progress-note workspace</p>
          <h1>
            Good documentation,
            <br />
            without the drag.
          </h1>
        </div>
        <button
          className="button primary"
          onClick={() => onNavigate('note-new')}
        >
          New note
        </button>
      </section>

      <section className="grid two">
        <article className="card">
          <div className="section-heading">
            <h2>Start with a client</h2>
            <a
              href="#client-new"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('client-new');
              }}
            >
              Add client
            </a>
          </div>

          {sortedClients.length > 0 ? (
            <form onSubmit={handleStartNote} className="stack">
              <div className="field">
                <label htmlFor="dashboard-client">Client — last name, first name</label>
                <select
                  id="dashboard-client"
                  required
                  value={selectedClient}
                  onChange={(e) => setSelectedClient(e.target.value)}
                >
                  <option value="">Choose a client…</option>
                  {sortedClients.map((client) => {
                    const { lastFirst } = formatClientNames(client);
                    return (
                      <option key={client.id} value={client.id}>
                        {lastFirst} — {client.client_code}
                      </option>
                    );
                  })}
                </select>
              </div>
              <button
                className="button primary"
                type="submit"
                disabled={!selectedClient}
              >
                Start note
              </button>
            </form>
          ) : (
            <p className="empty">Add a client profile to begin a note.</p>
          )}
        </article>

        <article className="card">
          <div className="section-heading">
            <h2>Draft notes</h2>
          </div>

          {sortedDrafts.length > 0 ? (
            <form onSubmit={handleOpenDraft} className="stack">
              <div className="field">
                <label htmlFor="dashboard-draft">
                  Draft — first name, last name ({sortedDrafts.length})
                </label>
                <select
                  id="dashboard-draft"
                  required
                  value={selectedDraft}
                  onChange={(e) => setSelectedDraft(e.target.value)}
                >
                  <option value="">Choose a draft…</option>
                  {sortedDrafts.map((note) => {
                    const client = clients.find((c) => c.id === note.client_id);
                    const clientName = client
                      ? formatClientNames(client).firstLast
                      : 'Unknown client';
                    const clientCode = client ? client.client_code : '';
                    return (
                      <option key={note.id} value={note.id}>
                        {clientName} — {note.service_date} {note.start_time} · {clientCode}
                      </option>
                    );
                  })}
                </select>
              </div>
              <button
                className="button primary"
                type="submit"
                disabled={!selectedDraft}
              >
                Open draft
              </button>
            </form>
          ) : (
            <p className="empty">No unfinished notes.</p>
          )}
        </article>
      </section>
    </>
  );
};
