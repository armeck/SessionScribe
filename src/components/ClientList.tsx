import React from 'react';
import { Client } from '../types';

interface ClientListProps {
  clients: Client[];
  onNavigate: (view: string, params?: Record<string, string>) => void;
}

export const ClientList: React.FC<ClientListProps> = ({ clients, onNavigate }) => {
  // Sort clients by client_code or record_name
  const sortedClients = [...clients].sort((a, b) =>
    a.client_code.localeCompare(b.client_code)
  );

  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">Profiles</p>
          <h1>Clients</h1>
        </div>
        <button
          className="button primary"
          onClick={() => onNavigate('client-new')}
        >
          Add client
        </button>
      </div>

      <div className="card table-wrap">
        <table>
          <thead>
            <tr>
              <th>Client</th>
              <th>Chart ID</th>
              <th>Date of birth</th>
              <th>Diagnosis</th>
              <th>Status</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {sortedClients.map((client) => {
              const displayName =
                client.record_name || client.preferred_name || 'Unnamed client';
              const showPreferred =
                client.preferred_name &&
                client.preferred_name.toLowerCase() !==
                  client.record_name.toLowerCase();

              return (
                <tr key={client.id}>
                  <td>
                    <strong>{displayName}</strong>
                    {showPreferred && (
                      <>
                        <br />
                        <span className="muted">
                          Goes by {client.preferred_name}
                        </span>
                      </>
                    )}
                  </td>
                  <td>{client.client_code}</td>
                  <td>{client.date_of_birth || '—'}</td>
                  <td>{client.diagnosis_code || '—'}</td>
                  <td>{client.active ? 'Active' : 'Inactive'}</td>
                  <td className="row-actions">
                    <button
                      className="link-button"
                      style={{ cursor: 'pointer', marginRight: '14px' }}
                      onClick={() =>
                        onNavigate('client-edit', { clientId: client.id })
                      }
                    >
                      Edit
                    </button>
                    <button
                      className="link-button delete-link"
                      style={{ cursor: 'pointer' }}
                      onClick={() =>
                        onNavigate('client-delete', { clientId: client.id })
                      }
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              );
            })}
            {sortedClients.length === 0 && (
              <tr>
                <td colSpan={6}>No clients yet.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
};
