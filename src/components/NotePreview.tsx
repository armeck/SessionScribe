import React, { useState } from 'react';
import type { Client, ProgressNote, PracticeProfile } from '../types';
import { api, ApiError, formatClientNames } from '../services/api';

interface NotePreviewProps {
  note: ProgressNote;
  client: Client;
  practiceProfile: PracticeProfile;
  onEdit: () => void;
  onNoteUpdated: (updated: ProgressNote) => void;
  onDeleteConfirmed: () => void;
}

export const NotePreview: React.FC<NotePreviewProps> = ({
  note,
  client,
  practiceProfile,
  onEdit,
  onNoteUpdated,
  onDeleteConfirmed,
}) => {
  const [showFirstConfirm, setShowFirstConfirm] = useState(false);
  const [showFinalConfirm, setShowFinalConfirm] = useState(false);
  const [deleteToken, setDeleteToken] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handlePrint = () => {
    setError('');
    window.print();
    setTimeout(() => {
      setShowFirstConfirm(true);
    }, 400);
  };

  const handleFirstConfirmOk = async () => {
    setError('');
    setBusy(true);
    try {
      const res = await api.confirmNotePrinted(note.id);
      onNoteUpdated(res.note);
      setDeleteToken(res.deleteToken);
      setShowFirstConfirm(false);
      setShowFinalConfirm(true);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Could not confirm printed state.'
      );
      setShowFirstConfirm(false);
    } finally {
      setBusy(false);
    }
  };

  const handleFinalDelete = async () => {
    setError('');
    setBusy(true);
    try {
      await api.deleteNote(note.id, deleteToken);
      onDeleteConfirmed();
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Deletion confirmation expired. The note was not deleted.'
      );
      setShowFinalConfirm(false);
      setDeleteToken('');
    } finally {
      setBusy(false);
    }
  };

  const { firstLast } = formatClientNames(client);
  const displayName = client.record_name || client.preferred_name || firstLast;

  const modalityLabels: Record<string, string> = {
    in_person: 'In person',
    telehealth: 'Telehealth',
    telephone: 'Telephone',
  };

  const serviceTypeLabels: Record<string, string> = {
    individual: 'Individual psychotherapy',
    family: 'Family psychotherapy',
    couples: 'Couples psychotherapy',
    group: 'Group psychotherapy',
  };

  const formatTime = (timeStr?: string) => {
    if (!timeStr) return '';
    const [h, m] = timeStr.split(':').map(Number);
    const date = new Date(2000, 0, 1, h, m);
    return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  };

  const formatDisplay =
    note.note_format === 'structured' ? 'Structured progress note' : 'SOAP';

  const struct = note.structured_data || {};

  return (
    <div className="print-container">
      {error && <div className="message error no-print">{error}</div>}

      <div className="preview-actions no-print">
        <button className="button secondary" onClick={onEdit}>
          Edit
        </button>
        <button className="button primary" id="print-note" onClick={handlePrint}>
          Print note
        </button>
      </div>

      <article className="printed-note">
        <header className="note-header">
          <div>
            <p className="eyebrow">Clinical progress note</p>
            <h1>{formatDisplay}</h1>
            {practiceProfile.practice_name && (
              <strong>{practiceProfile.practice_name}</strong>
            )}
          </div>
          <div className="provider">
            <strong>
              {practiceProfile.clinician_name || 'Clinician'}
              {practiceProfile.credentials
                ? `, ${practiceProfile.credentials}`
                : ''}
            </strong>
            {practiceProfile.license_number && (
              <small>License {practiceProfile.license_number}</small>
            )}
            {practiceProfile.address && (
              <small style={{ whiteSpace: 'pre-line' }}>
                {practiceProfile.address}
              </small>
            )}
            {(practiceProfile.phone || practiceProfile.email) && (
              <small>
                {practiceProfile.phone}
                {practiceProfile.phone && practiceProfile.email ? ' · ' : ''}
                {practiceProfile.email}
              </small>
            )}
            {practiceProfile.fax && <small>Fax {practiceProfile.fax}</small>}
          </div>
        </header>

        <section className="note-meta">
          <div>
            <span>Client</span>
            <strong>{displayName}</strong>
          </div>
          <div>
            <span>Chart ID</span>
            <strong>{client.client_code}</strong>
          </div>
          <div>
            <span>Date of birth</span>
            <strong>{client.date_of_birth || '—'}</strong>
          </div>
          {client.preferred_name &&
            client.preferred_name !== client.record_name && (
              <div>
                <span>Preferred name</span>
                <strong>{client.preferred_name}</strong>
              </div>
            )}
          <div>
            <span>Service date</span>
            <strong>{note.service_date}</strong>
          </div>
          <div>
            <span>Time</span>
            <strong>
              {formatTime(note.start_time)}–{formatTime(note.end_time)} (
              {note.duration_minutes} min)
            </strong>
          </div>
          <div>
            <span>Service</span>
            <strong>{serviceTypeLabels[note.service_type] || note.service_type}</strong>
          </div>
          <div>
            <span>Modality</span>
            <strong>{modalityLabels[note.modality] || note.modality}</strong>
          </div>
          <div className="wide">
            <span>Diagnosis</span>
            <strong>
              {note.diagnosis_code}
              {note.diagnosis_description
                ? ` — ${note.diagnosis_description}`
                : ''}
            </strong>
          </div>
          {note.additional_diagnosis_code && (
            <div className="wide">
              <span>Additional diagnosis</span>
              <strong>
                {note.additional_diagnosis_code}
                {note.additional_diagnosis_description
                  ? ` — ${note.additional_diagnosis_description}`
                  : ''}
              </strong>
            </div>
          )}
        </section>

        {note.note_format === 'structured' ? (
          <>
            {(struct.attendance || struct.cpt || struct.attendance_notes) && (
              <section className="note-section structured-print">
                <h2>Attendance and billing</h2>
                {struct.attendance && (
                  <p>
                    <strong>Attendance:</strong> {struct.attendance}
                  </p>
                )}
                {struct.cpt && (
                  <p>
                    <strong>CPT code (clinician-entered):</strong> {struct.cpt}
                  </p>
                )}
                {struct.attendance_notes && (
                  <p style={{ whiteSpace: 'pre-line' }}>
                    <strong>Attendance / rescheduling details:</strong>{' '}
                    {struct.attendance_notes}
                  </p>
                )}
              </section>
            )}

            {struct.topics && struct.topics.length > 0 && (
              <section className="note-section structured-print">
                <h2>Topics / themes</h2>
                {struct.topics.map((t, i) => (
                  <div key={i} style={{ marginBottom: '8px' }}>
                    <p>
                      <strong>{t.category}:</strong> {t.notes || 'Discussed'}
                    </p>
                  </div>
                ))}
              </section>
            )}

            {struct.goals && struct.goals.length > 0 && (
              <section className="note-section structured-print">
                <h2>Goals and outcomes</h2>
                {struct.goals.map((g, i) => (
                  <div key={i} style={{ marginBottom: '10px' }}>
                    <p>
                      <strong>Session goal / objective:</strong> {g.goal}
                    </p>
                    {g.outcome && (
                      <p style={{ whiteSpace: 'pre-line' }}>
                        <strong>Outcome / progress:</strong> {g.outcome}
                      </p>
                    )}
                  </div>
                ))}
              </section>
            )}

            {struct.interventions && struct.interventions.length > 0 && (
              <section className="note-section structured-print">
                <h2>Interventions</h2>
                {struct.interventions.map((item, i) => (
                  <div key={i} style={{ marginBottom: '8px' }}>
                    <p>
                      <strong>{item.category}:</strong>{' '}
                      {item.notes || 'Administered'}
                    </p>
                  </div>
                ))}
              </section>
            )}

            {struct.symptoms && struct.symptoms.length > 0 && (
              <section className="note-section structured-print">
                <h2>Symptoms and change</h2>
                {struct.symptoms.map((s, i) => (
                  <div key={i} style={{ marginBottom: '8px' }}>
                    <p>
                      <strong>{s.symptom}:</strong> Severity:{' '}
                      {s.severity !== '' ? s.severity : 'Not assessed'}
                      {s.change ? ` · Change: ${s.change}` : ''}
                    </p>
                  </div>
                ))}
              </section>
            )}

            {(struct.mood ||
              struct.affect ||
              struct.mental_status ||
              struct.sleep ||
              struct.participation ||
              struct.follow_through ||
              struct.response ||
              struct.observations) && (
              <section className="note-section structured-print">
                <h2>Clinical observations</h2>
                {struct.mood && (
                  <p>
                    <strong>Mood:</strong> {struct.mood}
                  </p>
                )}
                {struct.affect && (
                  <p>
                    <strong>Affect:</strong> {struct.affect}
                  </p>
                )}
                {struct.mental_status && (
                  <p style={{ whiteSpace: 'pre-line' }}>
                    <strong>Mental status observations:</strong>{' '}
                    {struct.mental_status}
                  </p>
                )}
                {struct.sleep && (
                  <p>
                    <strong>Sleep:</strong> {struct.sleep}
                  </p>
                )}
                {struct.participation && (
                  <p>
                    <strong>Participation:</strong> {struct.participation}
                  </p>
                )}
                {struct.follow_through && (
                  <p style={{ whiteSpace: 'pre-line' }}>
                    <strong>Treatment follow-through and barriers:</strong>{' '}
                    {struct.follow_through}
                  </p>
                )}
                {struct.response && (
                  <p style={{ whiteSpace: 'pre-line' }}>
                    <strong>Client response to interventions:</strong>{' '}
                    {struct.response}
                  </p>
                )}
                {struct.observations && (
                  <p style={{ whiteSpace: 'pre-line' }}>
                    <strong>Other observations / functional impact:</strong>{' '}
                    {struct.observations}
                  </p>
                )}
              </section>
            )}

            {(struct.suicide || struct.violence) && (
              <section className="note-section structured-print">
                <h2>Safety assessment</h2>
                {struct.suicide && (
                  <p style={{ whiteSpace: 'pre-line' }}>
                    <strong>Suicide / self-harm assessment and actions:</strong>{' '}
                    {struct.suicide}
                  </p>
                )}
                {struct.violence && (
                  <p style={{ whiteSpace: 'pre-line' }}>
                    <strong>
                      Violence / harm-to-others assessment and actions:
                    </strong>{' '}
                    {struct.violence}
                  </p>
                )}
              </section>
            )}

            {(struct.clinical_assessment ||
              struct.diagnosis_change ||
              struct.plan_change) && (
              <section className="note-section structured-print">
                <h2>Assessment and treatment plan</h2>
                {struct.clinical_assessment && (
                  <p style={{ whiteSpace: 'pre-line' }}>
                    <strong>
                      Clinical assessment and rationale for continued treatment:
                    </strong>{' '}
                    {struct.clinical_assessment}
                  </p>
                )}
                {struct.diagnosis_change && (
                  <p>
                    <strong>Diagnosis review:</strong> {struct.diagnosis_change}
                    {struct.diagnosis_rationale &&
                      ` — ${struct.diagnosis_rationale}`}
                  </p>
                )}
                {struct.plan_change && (
                  <p>
                    <strong>Treatment plan review:</strong> {struct.plan_change}
                    {struct.plan_rationale && ` — ${struct.plan_rationale}`}
                  </p>
                )}
              </section>
            )}

            {(struct.homework ||
              struct.next_appointment ||
              struct.referral) && (
              <section className="note-section structured-print">
                <h2>Follow-up</h2>
                {struct.homework && (
                  <p style={{ whiteSpace: 'pre-line' }}>
                    <strong>Homework / between-session plan:</strong>{' '}
                    {struct.homework}
                  </p>
                )}
                {struct.next_appointment && (
                  <p>
                    <strong>Next appointment:</strong> {struct.next_appointment}
                  </p>
                )}
                {struct.referral && (
                  <p style={{ whiteSpace: 'pre-line' }}>
                    <strong>Referral / consultation:</strong> {struct.referral}
                  </p>
                )}
              </section>
            )}
          </>
        ) : (
          <>
            <section className="note-section">
              <h2>
                <span>S</span> Subjective
              </h2>
              <p style={{ whiteSpace: 'pre-line' }}>
                {note.subjective || 'None recorded'}
              </p>
            </section>

            <section className="note-section">
              <h2>
                <span>O</span> Objective
              </h2>
              <p style={{ whiteSpace: 'pre-line' }}>
                {note.objective || 'None recorded'}
              </p>
            </section>

            <section className="note-section">
              <h2>
                <span>A</span> Assessment
              </h2>
              <p style={{ whiteSpace: 'pre-line' }}>
                {note.assessment || 'None recorded'}
              </p>
            </section>

            <section className="note-section">
              <h2>
                <span>P</span> Plan
              </h2>
              <p style={{ whiteSpace: 'pre-line' }}>
                {note.plan || 'None recorded'}
              </p>
            </section>

            {note.treatment_progress && (
              <section className="note-section compact">
                <h2>Treatment-plan progress</h2>
                <p style={{ whiteSpace: 'pre-line' }}>
                  {note.treatment_progress}
                </p>
              </section>
            )}

            {note.risk_assessment && (
              <section className="note-section compact">
                <h2>Risk assessment</h2>
                <p style={{ whiteSpace: 'pre-line' }}>{note.risk_assessment}</p>
              </section>
            )}
          </>
        )}

        <footer className="signature">
          <div>
            <span>Provider signature</span>
            <div className="signature-line"></div>
            <strong>
              {practiceProfile.clinician_name || 'Clinician'}
              {practiceProfile.credentials
                ? `, ${practiceProfile.credentials}`
                : ''}
            </strong>
            {practiceProfile.npi && (
              <small>NPI {practiceProfile.npi}</small>
            )}
          </div>
          <div>
            <span>Date signed</span>
            <div className="signature-line"></div>
          </div>
        </footer>
      </article>

      {showFirstConfirm && (
        <div
          className="no-print"
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(12,22,19,0.72)',
            display: 'grid',
            placeItems: 'center',
            zIndex: 1000,
            padding: '16px',
          }}
        >
          <div className="card stack" style={{ maxWidth: '480px', width: '100%' }}>
            <h2>Printed successfully and ready to delete?</h2>
            <p>
              Only click OK if the complete note is on paper and you want to
              delete the electronic working copy. A final confirmation follows.
            </p>
            <div className="modal-actions">
              <button
                className="button danger"
                type="button"
                onClick={handleFirstConfirmOk}
                disabled={busy}
              >
                {busy ? 'Please wait…' : 'OK'}
              </button>
              <button
                className="button secondary"
                type="button"
                onClick={() => setShowFirstConfirm(false)}
                disabled={busy}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {showFinalConfirm && (
        <div
          className="no-print"
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(12,22,19,0.72)',
            display: 'grid',
            placeItems: 'center',
            zIndex: 1000,
            padding: '16px',
          }}
        >
          <div className="card stack" style={{ maxWidth: '480px', width: '100%' }}>
            <p className="eyebrow">Final confirmation</p>
            <h2>Permanently delete the working copy?</h2>
            <p>
              The printed note for <strong>{client.client_code}</strong> dated{' '}
              <strong>{note.service_date}</strong> should now be placed in the
              official physical file.
            </p>
            <p>Deletion cannot be undone from the app. Backups are not erased.</p>
            <div className="modal-actions">
              <button
                className="button danger"
                type="button"
                onClick={handleFinalDelete}
                disabled={busy}
              >
                {busy ? 'Deleting…' : 'OK'}
              </button>
              <button
                className="button secondary"
                type="button"
                onClick={() => {
                  setShowFinalConfirm(false);
                  setDeleteToken('');
                }}
                disabled={busy}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
