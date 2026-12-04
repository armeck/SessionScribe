import React, { useState } from 'react';
import type { Client, ProgressNote } from '../types';
import { api, ApiError } from '../services/api';

interface ClientDeleteProps {
  client: Client;
  notes: ProgressNote[];
  onConfirmDelete: (id: string) => void;
  onCancel: () => void;
}

export const ClientDelete: React.FC<ClientDeleteProps> = ({
  client,
  notes,
  onConfirmDelete,
  onCancel,
}) => {
  const clientNotes = notes.filter((n) => n.client_id === client.id);
  const noteCount = clientNotes.length;
  const [step, setStep] = useState<1 | 2>(1);
  const [deleteToken, setDeleteToken] = useState<string>('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const displayName =
    client.record_name || client.preferred_name || client.client_code;

  const handleInitialClick = async () => {
    setError('');
    setBusy(true);
    try {
      const res = await api.requestClientDeleteToken(client.id);
      setDeleteToken(res.deleteToken);
      setStep(2);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Could not start deletion confirmation.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleFinalConfirm = async () => {
    setError('');
    setBusy(true);
    try {
      await api.deleteClient(client.id, deleteToken);
      onConfirmDelete(client.id);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Deletion could not be completed.'
      );
      setStep(1);
      setDeleteToken('');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="danger-card">
      <p className="eyebrow">Permanent deletion</p>
      <h1>Delete {displayName}?</h1>
      <p>
        Chart ID: <strong>{client.client_code}</strong>
      </p>

      {error && <div className="message error">{error}</div>}

      {noteCount > 0 ? (
        <>
          <div className="message error">
            This client has {noteCount} session note
            {noteCount === 1 ? '' : 's'}. The client cannot be deleted until those
            notes have been printed and deleted or otherwise handled according to
            practice policy.
          </div>
          <button className="button secondary" onClick={onCancel}>
            Return to clients
          </button>
        </>
      ) : step === 1 ? (
        <>
          <p>
            This permanently removes the client profile. Two confirmations are
            required; canceling either keeps it.
          </p>
          <div className="actions">
            <button
              className="button danger"
              onClick={handleInitialClick}
              disabled={busy}
            >
              {busy ? 'Preparing…' : 'Delete client profile'}
            </button>
            <button className="button secondary" onClick={onCancel}>
              Cancel
            </button>
          </div>
        </>
      ) : (
        <div
          className="card stack"
          style={{
            marginTop: '20px',
            border: '2px solid var(--danger)',
          }}
        >
          <h2>Final confirmation</h2>
          <p>
            Permanently delete this client (<strong>{displayName}</strong>,{' '}
            {client.client_code})? This cannot be undone.
          </p>
          <div className="modal-actions">
            <button
              className="button danger"
              type="button"
              onClick={handleFinalConfirm}
              disabled={busy}
            >
              {busy ? 'Deleting…' : 'OK'}
            </button>
            <button
              className="button secondary"
              type="button"
              onClick={() => {
                setStep(1);
                setDeleteToken('');
              }}
              disabled={busy}
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </section>
  );
};
