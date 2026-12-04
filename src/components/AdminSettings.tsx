import React, { useState } from 'react';
import type { PracticeProfile, Palette, NoteFormat } from '../types';
import { api, ApiError, setAuthToken, type SystemInfo } from '../services/api';

interface AdminSettingsProps {
  profile: PracticeProfile;
  systemInfo: SystemInfo;
  onSaveProfile: (profile: PracticeProfile) => Promise<void>;
  onRefreshData: () => Promise<void>;
}

export const AdminSettings: React.FC<AdminSettingsProps> = ({
  profile,
  systemInfo,
  onSaveProfile,
  onRefreshData,
}) => {
  const [formData, setFormData] = useState<PracticeProfile>({ ...profile });
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [profileMessage, setProfileMessage] = useState<{
    text: string;
    isError?: boolean;
  } | null>(null);
  const [passwordMessage, setPasswordMessage] = useState<{
    text: string;
    isError: boolean;
  } | null>(null);
  const [utilityMessage, setUtilityMessage] = useState<{
    text: string;
    isError?: boolean;
  } | null>(null);
  const [confirmResetSnippets, setConfirmResetSnippets] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [busyUtility, setBusyUtility] = useState(false);

  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setProfileMessage(null);
    try {
      await onSaveProfile(formData);
      setProfileMessage({ text: 'Practice settings saved.' });
      setTimeout(() => setProfileMessage(null), 4000);
    } catch (err) {
      setProfileMessage({
        text: err instanceof ApiError ? err.message : 'Could not save settings.',
        isError: true,
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordMessage(null);

    if (newPassword.length < 12) {
      setPasswordMessage({
        text: 'New password must be at least 12 characters.',
        isError: true,
      });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordMessage({
        text: 'New password and confirmation do not match.',
        isError: true,
      });
      return;
    }

    setSavingPassword(true);
    try {
      const res = await api.changePassword({
        currentPassword,
        newPassword,
        confirmPassword,
      });
      setAuthToken(res.token);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordMessage({
        text: res.message,
        isError: false,
      });
      setTimeout(() => setPasswordMessage(null), 5000);
    } catch (err) {
      setPasswordMessage({
        text:
          err instanceof ApiError
            ? err.message
            : 'Could not change password.',
        isError: true,
      });
    } finally {
      setSavingPassword(false);
    }
  };

  const handleSeedClients = async () => {
    setBusyUtility(true);
    setUtilityMessage(null);
    try {
      const res = await api.seedSampleClients();
      await onRefreshData();
      setUtilityMessage({
        text: `Created ${res.created} fictional sample clients; skipped ${res.skipped} existing chart IDs (DEMO-001 through DEMO-025).`,
      });
    } catch (err) {
      setUtilityMessage({
        text:
          err instanceof ApiError
            ? err.message
            : 'Could not seed sample clients.',
        isError: true,
      });
    } finally {
      setBusyUtility(false);
    }
  };

  const handleResetSnippets = async () => {
    setBusyUtility(true);
    setUtilityMessage(null);
    try {
      await api.resetSnippets();
      await onRefreshData();
      setConfirmResetSnippets(false);
      setUtilityMessage({
        text: 'Starter clinical snippets restored.',
      });
    } catch (err) {
      setUtilityMessage({
        text:
          err instanceof ApiError ? err.message : 'Could not reset snippets.',
        isError: true,
      });
    } finally {
      setBusyUtility(false);
    }
  };

  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">Administration</p>
          <h1>Practice settings</h1>
        </div>
      </div>

      <div className="settings-grid">
        <form onSubmit={handleProfileSubmit} className="card stack">
          <div>
            <h2>Practice and clinician</h2>
            <p className="hint settings-intro">
              These details appear on printed progress notes.
            </p>
          </div>

          {profileMessage && (
            <div className={`message ${profileMessage.isError ? 'error' : ''}`}>
              {profileMessage.text}
            </div>
          )}

          <div className="field compact-setting">
            <label htmlFor="id_profile-palette">Palette</label>
            <select
              id="id_profile-palette"
              value={formData.palette}
              onChange={(e) => {
                const newPalette = e.target.value as Palette;
                setFormData((prev) => ({ ...prev, palette: newPalette }));
                document.documentElement.dataset.palette = newPalette;
              }}
            >
              <option value="default">Default</option>
              <option value="dreamland">Dreamland</option>
              <option value="fiery-ocean">Fiery Ocean</option>
              <option value="rustic-chic">Rustic Chic</option>
            </select>
            <p className="hint">
              Applied throughout SessionScribe with the Light, Dark, or Auto
              color mode selected above.
            </p>
          </div>

          <div className="field">
            <label htmlFor="id_default_note_format">Default note format</label>
            <select
              id="id_default_note_format"
              value={formData.default_note_format}
              onChange={(e) =>
                setFormData((prev) => ({
                  ...prev,
                  default_note_format: e.target.value as NoteFormat,
                }))
              }
            >
              <option value="structured">Structured progress note</option>
              <option value="soap">SOAP</option>
            </select>
            <p className="hint">
              Used for new notes only. Existing notes retain their format.
            </p>
          </div>

          <div className="field">
            <label htmlFor="id_practice_name">Practice name</label>
            <input
              id="id_practice_name"
              type="text"
              value={formData.practice_name}
              onChange={(e) =>
                setFormData((prev) => ({
                  ...prev,
                  practice_name: e.target.value,
                }))
              }
            />
          </div>

          <div className="field">
            <label htmlFor="id_address">Address</label>
            <textarea
              id="id_address"
              rows={3}
              placeholder={'Street address\nCity, State ZIP'}
              value={formData.address}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, address: e.target.value }))
              }
            />
          </div>

          <div className="settings-pair">
            <div className="field">
              <label htmlFor="id_phone">Phone</label>
              <input
                id="id_phone"
                type="tel"
                value={formData.phone}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, phone: e.target.value }))
                }
              />
            </div>
            <div className="field">
              <label htmlFor="id_fax">Fax (optional)</label>
              <input
                id="id_fax"
                type="tel"
                value={formData.fax}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, fax: e.target.value }))
                }
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="id_email">Email</label>
            <input
              id="id_email"
              type="email"
              value={formData.email}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, email: e.target.value }))
              }
            />
          </div>

          <div className="field">
            <label htmlFor="id_clinician_name">Clinician name</label>
            <input
              id="id_clinician_name"
              type="text"
              value={formData.clinician_name}
              onChange={(e) =>
                setFormData((prev) => ({
                  ...prev,
                  clinician_name: e.target.value,
                }))
              }
            />
          </div>

          <div className="settings-pair">
            <div className="field">
              <label htmlFor="id_credentials">Credentials</label>
              <input
                id="id_credentials"
                type="text"
                placeholder="LPC"
                value={formData.credentials}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    credentials: e.target.value,
                  }))
                }
              />
            </div>
            <div className="field">
              <label htmlFor="id_license_number">License number</label>
              <input
                id="id_license_number"
                type="text"
                value={formData.license_number}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    license_number: e.target.value,
                  }))
                }
              />
            </div>
          </div>

          <div className="field compact-setting">
            <label htmlFor="id_npi">NPI (optional)</label>
            <input
              id="id_npi"
              type="text"
              inputMode="numeric"
              value={formData.npi}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, npi: e.target.value }))
              }
            />
          </div>

          <div className="actions">
            <button
              className="button primary"
              type="submit"
              disabled={savingProfile}
            >
              {savingProfile ? 'Saving…' : 'Save practice settings'}
            </button>
          </div>
        </form>

        <div className="stack settings-side">
          <form onSubmit={handlePasswordSubmit} className="card stack">
            <div>
              <h2>Change password</h2>
              <p className="hint settings-intro">
                {systemInfo.envPasswordManaged
                  ? 'Password is controlled by SESSION_SCRIBE_PASSWORD in your environment configuration.'
                  : 'Current password verification is required (12+ characters).'}
              </p>
            </div>

            {passwordMessage && (
              <div
                className={`message ${passwordMessage.isError ? 'error' : ''}`}
              >
                {passwordMessage.text}
              </div>
            )}

            <div className="field">
              <label htmlFor="id_current_password">Current password</label>
              <input
                id="id_current_password"
                type="password"
                required
                disabled={systemInfo.envPasswordManaged}
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
              />
            </div>

            <div className="field">
              <label htmlFor="id_new_password">New password</label>
              <input
                id="id_new_password"
                type="password"
                required
                minLength={12}
                disabled={systemInfo.envPasswordManaged}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </div>

            <div className="field">
              <label htmlFor="id_confirm_password">Confirm new password</label>
              <input
                id="id_confirm_password"
                type="password"
                required
                minLength={12}
                disabled={systemInfo.envPasswordManaged}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
            </div>

            <div className="actions">
              <button
                className="button primary"
                type="submit"
                disabled={savingPassword || systemInfo.envPasswordManaged}
              >
                {savingPassword ? 'Updating…' : 'Change password'}
              </button>
            </div>
          </form>

          <section className="card">
            <h2>System information</h2>
            <dl className="system-info">
              <dt>Diagnosis reference</dt>
              <dd>{systemInfo.icdVersion}</dd>
              <dt>Storage</dt>
              <dd>
                {systemInfo.storageMode === 'encrypted-sqlite'
                  ? 'AES-256-GCM encrypted local SQLite database'
                  : 'Encrypted in-memory SQLite (set FIELD_ENCRYPTION_KEY to persist to disk)'}
              </dd>
              <dt>Access</dt>
              <dd>Single-clinician account</dd>
            </dl>
          </section>

          <section className="card">
            <h2>Clinical utilities</h2>
            <div className="stack">
              <p className="hint">
                Manage fictional sample profiles and clinical snippet libraries.
              </p>
              {utilityMessage && (
                <div
                  className={`message ${utilityMessage.isError ? 'error' : ''}`}
                >
                  {utilityMessage.text}
                </div>
              )}
              <button
                type="button"
                className="button secondary"
                onClick={handleSeedClients}
                disabled={busyUtility}
              >
                Seed 25 sample clients
              </button>
              {!confirmResetSnippets ? (
                <button
                  type="button"
                  className="button secondary"
                  onClick={() => setConfirmResetSnippets(true)}
                  disabled={busyUtility}
                >
                  Reset starter snippets
                </button>
              ) : (
                <div className="actions">
                  <button
                    type="button"
                    className="button danger"
                    onClick={handleResetSnippets}
                    disabled={busyUtility}
                  >
                    Confirm reset
                  </button>
                  <button
                    type="button"
                    className="button secondary"
                    onClick={() => setConfirmResetSnippets(false)}
                    disabled={busyUtility}
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          </section>
        </div>
      </div>
    </>
  );
};
