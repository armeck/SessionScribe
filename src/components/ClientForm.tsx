import React, { useState, useEffect } from 'react';
import { Client, PronounChoice } from '../types';
import {
  behavioralDiagnoses,
  diagnosisLabel,
  parseDiagnosis,
} from '../data/diagnoses';

interface ClientFormProps {
  initialClient?: Client;
  onSave: (clientData: Partial<Client>) => void;
  onCancel: () => void;
}

export const ClientForm: React.FC<ClientFormProps> = ({
  initialClient,
  onSave,
  onCancel,
}) => {
  const isEditing = Boolean(initialClient);

  // Split name into first and last if editing
  const getInitialNames = () => {
    if (!initialClient) return { first: '', last: '' };
    const name = initialClient.record_name.trim();
    if (name.includes(',')) {
      const parts = name.split(',');
      return { last: parts[0]?.trim() || '', first: parts[1]?.trim() || '' };
    }
    const [first, ...rest] = name.split(' ');
    return { first: first || '', last: rest.join(' ').trim() };
  };

  const initialNames = getInitialNames();
  const [firstName, setFirstName] = useState(initialNames.first);
  const [lastName, setLastName] = useState(initialNames.last);
  const [preferredName, setPreferredName] = useState(
    initialClient?.preferred_name || ''
  );
  const [dateOfBirth, setDateOfBirth] = useState(
    initialClient?.date_of_birth || ''
  );
  const [pronouns, setPronouns] = useState<PronounChoice>(
    (initialClient?.pronouns as PronounChoice) || ''
  );
  const [diagnosisLookup, setDiagnosisLookup] = useState(
    initialClient
      ? diagnosisLabel(
          initialClient.diagnosis_code,
          initialClient.diagnosis_description
        )
      : ''
  );
  const [active, setActive] = useState(initialClient?.active ?? true);
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!firstName.trim()) {
      setError('First name is required.');
      return;
    }

    const { code, description } = parseDiagnosis(diagnosisLookup);
    const fullName = `${firstName.trim()} ${lastName.trim()}`.trim();

    onSave({
      ...(initialClient ? { id: initialClient.id } : {}),
      record_name: fullName,
      preferred_name: preferredName.trim(),
      date_of_birth: dateOfBirth,
      pronouns,
      diagnosis_code: code,
      diagnosis_description: description,
      active,
    });
  };

  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">SessionScribe</p>
          <h1>{isEditing ? 'Edit client' : 'New client'}</h1>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="card form-card stack">
        {error && <div className="message error">{error}</div>}

        <div className="client-name-grid">
          <div className="field">
            <label htmlFor="id_first_name">First name</label>
            <input
              id="id_first_name"
              type="text"
              required
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="id_last_name">Last name</label>
            <input
              id="id_last_name"
              type="text"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
            />
          </div>
        </div>

        <div className="field preferred-name-field">
          <label htmlFor="id_preferred_name">Preferred name</label>
          <input
            id="id_preferred_name"
            type="text"
            placeholder="Nickname"
            value={preferredName}
            onChange={(e) => setPreferredName(e.target.value)}
          />
          <p className="hint">Optional nickname or name the client uses.</p>
        </div>

        <div className="field">
          <label htmlFor="id_date_of_birth">Date of birth</label>
          <input
            id="id_date_of_birth"
            type="date"
            value={dateOfBirth}
            onChange={(e) => setDateOfBirth(e.target.value)}
          />
        </div>

        <div className="field">
          <label htmlFor="id_pronouns">Pronouns</label>
          <select
            id="id_pronouns"
            value={pronouns}
            onChange={(e) => setPronouns(e.target.value as PronounChoice)}
          >
            <option value="">Select pronouns</option>
            <option value="she/her">She / her</option>
            <option value="he/him">He / him</option>
            <option value="they/them">They / them</option>
            <option value="use-name">Use name only</option>
            <option value="other">Other / ask client</option>
            <option value="not-provided">Not provided</option>
          </select>
        </div>

        <div className="field">
          <label htmlFor="id_diagnosis_lookup">Primary diagnosis</label>
          <input
            id="id_diagnosis_lookup"
            type="text"
            list="diagnosis-options"
            autoComplete="off"
            placeholder="Search code or description"
            value={diagnosisLookup}
            onChange={(e) => setDiagnosisLookup(e.target.value)}
          />
          <p className="hint">
            This becomes the primary diagnosis on new session notes.
          </p>
        </div>

        {isEditing && (
          <div className="field checkbox-field-wrap">
            <div className="checkbox-field">
              <input
                id="id_active"
                type="checkbox"
                checked={active}
                onChange={(e) => setActive(e.target.checked)}
              />
              <label htmlFor="id_active">Currently active client</label>
            </div>
            <p className="hint">
              Clear this to archive the client. Existing records will not be deleted.
            </p>
          </div>
        )}

        <datalist id="diagnosis-options">
          {behavioralDiagnoses.map((item) => (
            <option
              key={item.code}
              value={`${item.code} — ${item.description}`}
            />
          ))}
        </datalist>

        <div className="actions">
          <button className="button primary" type="submit">
            Save
          </button>
          <button
            className="button secondary"
            type="button"
            onClick={onCancel}
          >
            Cancel
          </button>
        </div>
      </form>
    </>
  );
};
