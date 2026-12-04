import React, { useState, useEffect, useMemo } from 'react';
import {
  Client,
  ProgressNote,
  Snippet,
  NoteFormat,
  ModalityChoice,
  ServiceTypeChoice,
  StructuredValues,
  StructuredRowTopic,
  StructuredRowGoal,
  StructuredRowIntervention,
  StructuredRowSymptom,
} from '../types';
import {
  behavioralDiagnoses,
  diagnosisLabel,
  parseDiagnosis,
} from '../data/diagnoses';
import { formatClientNames } from '../services/api';

interface NoteEditorProps {
  initialNote?: ProgressNote;
  clients: Client[];
  snippets: Snippet[];
  defaultFormat: NoteFormat;
  preselectedClientId?: string;
  onSave: (note: Partial<ProgressNote> & { client_id: string }) => void;
  onCancel: () => void;
}

const TOPICS = [
  'Homework',
  'Relationships',
  'Stressors',
  'Identity / role',
  'Work',
  'Alcohol / drugs',
  'Family of origin',
  'Sexual concerns',
  'Parenting',
  'Other',
];

const INTERVENTIONS = [
  'Insight-oriented',
  'Behavioral',
  'Cognitive',
  'Homework assigned',
  'Family',
  'Relationship',
  'Problem solving',
  'Supportive',
  'Other',
];

export const NoteEditor: React.FC<NoteEditorProps> = ({
  initialNote,
  clients,
  snippets,
  defaultFormat,
  preselectedClientId,
  onSave,
  onCancel,
}) => {
  const isEditing = Boolean(initialNote);

  // Client ID
  const [clientId, setClientId] = useState<string>(
    initialNote?.client_id || preselectedClientId || ''
  );

  // Format
  const [noteFormat, setNoteFormat] = useState<NoteFormat>(
    initialNote?.note_format || defaultFormat
  );

  // Date & Time
  const todayStr = new Date().toISOString().split('T')[0];
  const [serviceDate, setServiceDate] = useState(
    initialNote?.service_date || todayStr
  );
  const [startTime, setStartTime] = useState(
    initialNote?.start_time || '09:00'
  );

  // Duration
  const initialDuration = initialNote?.duration_minutes ?? 60;
  const initialDurationPreset = [30, 60, 90].includes(initialDuration)
    ? String(initialDuration)
    : 'custom';

  const [durationPreset, setDurationPreset] = useState(initialDurationPreset);
  const [customMinutes, setCustomMinutes] = useState(
    initialDurationPreset === 'custom' ? initialDuration : 45
  );

  // Modality & Service Type
  const [modality, setModality] = useState<ModalityChoice>(
    initialNote?.modality || 'in_person'
  );
  const [serviceType, setServiceType] = useState<ServiceTypeChoice>(
    initialNote?.service_type || 'individual'
  );

  // Diagnoses
  const [diagnosisLookup, setDiagnosisLookup] = useState('');
  const [additionalDiagnosisLookup, setAdditionalDiagnosisLookup] =
    useState('');

  // SOAP fields
  const [subjective, setSubjective] = useState(initialNote?.subjective || '');
  const [objective, setObjective] = useState(initialNote?.objective || '');
  const [assessment, setAssessment] = useState(initialNote?.assessment || '');
  const [plan, setPlan] = useState(initialNote?.plan || '');
  const [treatmentProgress, setTreatmentProgress] = useState(
    initialNote?.treatment_progress || ''
  );
  const [riskAssessment, setRiskAssessment] = useState(
    initialNote?.risk_assessment || ''
  );

  // Structured fields
  const [structuredData, setStructuredData] = useState<StructuredValues>(
    initialNote?.structured_data || {
      topics: [],
      goals: [],
      interventions: [],
      symptoms: [],
    }
  );

  const [error, setError] = useState('');

  // Initialize diagnosis from note or client
  useEffect(() => {
    if (initialNote) {
      setDiagnosisLookup(
        diagnosisLabel(
          initialNote.diagnosis_code,
          initialNote.diagnosis_description
        )
      );
      setAdditionalDiagnosisLookup(
        diagnosisLabel(
          initialNote.additional_diagnosis_code,
          initialNote.additional_diagnosis_description
        )
      );
    } else if (clientId) {
      const selectedClient = clients.find((c) => c.id === clientId);
      if (selectedClient && selectedClient.diagnosis_code) {
        setDiagnosisLookup(
          diagnosisLabel(
            selectedClient.diagnosis_code,
            selectedClient.diagnosis_description
          )
        );
      }
    }
  }, [clientId, initialNote]);

  // Handle client selection change
  const handleClientChange = (newClientId: string) => {
    setClientId(newClientId);
    const selected = clients.find((c) => c.id === newClientId);
    if (selected && selected.diagnosis_code) {
      setDiagnosisLookup(
        diagnosisLabel(
          selected.diagnosis_code,
          selected.diagnosis_description
        )
      );
    }
  };

  // Calculate End Time
  const calculatedEndTime = useMemo(() => {
    const mins =
      durationPreset === 'custom' ? Number(customMinutes) : Number(durationPreset);
    if (!startTime || !mins || mins < 1) {
      return { timeStr: '', displayStr: 'after selecting a start time and valid duration' };
    }
    const [h, m] = startTime.split(':').map(Number);
    const totalMins = h * 60 + m + mins;
    const endMinutes = totalMins % (24 * 60);
    const endHours = Math.floor(endMinutes / 60);
    const endMins = endMinutes % 60;
    const timeStr = `${String(endHours).padStart(2, '0')}:${String(
      endMins
    ).padStart(2, '0')}`;

    const dateObj = new Date(2000, 0, 1, endHours, endMins);
    let displayStr = dateObj.toLocaleTimeString([], {
      hour: 'numeric',
      minute: '2-digit',
    });
    if (totalMins >= 24 * 60) {
      displayStr += ' (next day)';
    }
    return { timeStr, displayStr };
  }, [startTime, durationPreset, customMinutes]);

  // Snippet toggler
  const toggleSnippet = (
    currentText: string,
    snippetContent: string
  ): string => {
    if (currentText.includes(snippetContent)) {
      // Remove snippet
      const escaped = snippetContent.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(`\\s*${escaped}`, 'g');
      return currentText.replace(regex, '').trim();
    } else {
      // Add snippet
      const separator = currentText.trim() ? ' ' : '';
      return `${currentText.trim()}${separator}${snippetContent}`;
    }
  };

  // Structured Field Helper
  const setStructuredField = (field: keyof StructuredValues, value: any) => {
    setStructuredData((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  // Repeatable rows helpers
  const handleTopicChipToggle = (category: string) => {
    setStructuredData((prev) => {
      const topics = prev.topics || [];
      const exists = topics.some((t) => t.category === category);
      if (exists) {
        return {
          ...prev,
          topics: topics.filter((t) => t.category !== category),
        };
      } else {
        return {
          ...prev,
          topics: [...topics, { category, notes: '' }],
        };
      }
    });
  };

  const handleInterventionChipToggle = (category: string) => {
    setStructuredData((prev) => {
      const interventions = prev.interventions || [];
      const exists = interventions.some((i) => i.category === category);
      if (exists) {
        return {
          ...prev,
          interventions: interventions.filter((i) => i.category !== category),
        };
      } else {
        return {
          ...prev,
          interventions: [...interventions, { category, notes: '' }],
        };
      }
    });
  };

  const addGoalRow = () => {
    setStructuredData((prev) => ({
      ...prev,
      goals: [...(prev.goals || []), { goal: '', outcome: '' }],
    }));
  };

  const removeGoalRow = (index: number) => {
    setStructuredData((prev) => ({
      ...prev,
      goals: (prev.goals || []).filter((_, i) => i !== index),
    }));
  };

  const addSymptomRow = () => {
    setStructuredData((prev) => ({
      ...prev,
      symptoms: [
        ...(prev.symptoms || []),
        { symptom: '', severity: '', change: '' },
      ],
    }));
  };

  const removeSymptomRow = (index: number) => {
    setStructuredData((prev) => ({
      ...prev,
      symptoms: (prev.symptoms || []).filter((_, i) => i !== index),
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientId) {
      setError('Please select a client.');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    const { code: primaryCode, description: primaryDesc } =
      parseDiagnosis(diagnosisLookup);
    if (!primaryCode) {
      setError('Please select or enter a primary diagnosis code.');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    const { code: addlCode, description: addlDesc } = parseDiagnosis(
      additionalDiagnosisLookup
    );

    // Validation for structured format
    if (noteFormat === 'structured') {
      if (
        structuredData.diagnosis_change === 'Changed' &&
        !structuredData.diagnosis_rationale?.trim()
      ) {
        setError('Describe the diagnosis change and its rationale.');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      if (
        structuredData.plan_change === 'Changed' &&
        !structuredData.plan_rationale?.trim()
      ) {
        setError('Describe the treatment plan change and its rationale.');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
    }

    const durationMins =
      durationPreset === 'custom'
        ? Number(customMinutes)
        : Number(durationPreset);

    onSave({
      ...(initialNote ? { id: initialNote.id } : {}),
      client_id: clientId,
      note_format: noteFormat,
      service_date: serviceDate,
      start_time: startTime,
      end_time: calculatedEndTime.timeStr,
      duration_minutes: durationMins,
      modality,
      service_type: serviceType,
      diagnosis_code: primaryCode,
      diagnosis_description: primaryDesc,
      additional_diagnosis_code: addlCode,
      additional_diagnosis_description: addlDesc,
      subjective,
      objective,
      assessment,
      plan,
      treatment_progress: treatmentProgress,
      risk_assessment: riskAssessment,
      structured_data: structuredData,
      status: initialNote?.status || 'draft',
    });
  };

  // Filter snippets by section
  const snippetsS = snippets.filter((s) => s.section === 'S' && s.active);
  const snippetsO = snippets.filter((s) => s.section === 'O' && s.active);
  const snippetsA = snippets.filter((s) => s.section === 'A' && s.active);
  const snippetsP = snippets.filter((s) => s.section === 'P' && s.active);

  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">Clinical progress note</p>
          <h1>{isEditing ? 'Edit note' : 'New session'}</h1>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="stack note-editor">
        {error && <div className="message error">{error}</div>}

        <section className="card">
          <h2>Session details</h2>
          <div className="form-grid">
            <div className="field field-client">
              <label htmlFor="id_note_format">Note format</label>
              <select
                id="id_note_format"
                value={noteFormat}
                disabled={isEditing}
                onChange={(e) => setNoteFormat(e.target.value as NoteFormat)}
              >
                <option value="structured">Structured progress note</option>
                <option value="soap">SOAP</option>
              </select>
            </div>

            <div className="field field-client">
              <label htmlFor="id_client">Client</label>
              <select
                id="id_client"
                required
                value={clientId}
                onChange={(e) => handleClientChange(e.target.value)}
              >
                <option value="">Choose a client…</option>
                {clients.map((c) => {
                  const { lastFirst } = formatClientNames(c);
                  return (
                    <option key={c.id} value={c.id}>
                      {lastFirst} — {c.client_code}
                    </option>
                  );
                })}
              </select>
            </div>

            <div className="field">
              <label htmlFor="id_service_date">Service date</label>
              <input
                id="id_service_date"
                type="date"
                required
                value={serviceDate}
                onChange={(e) => setServiceDate(e.target.value)}
              />
            </div>

            <div className="field">
              <label htmlFor="id_start_time">Start time</label>
              <input
                id="id_start_time"
                type="time"
                required
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
              />
            </div>

            <div className="field">
              <label htmlFor="id_duration_minutes">Duration</label>
              <select
                id="id_duration_minutes"
                value={durationPreset}
                onChange={(e) => setDurationPreset(e.target.value)}
              >
                <option value="30">30 minutes</option>
                <option value="60">1 hour</option>
                <option value="90">1.5 hours</option>
                <option value="custom">Custom minutes</option>
              </select>
              <p className="hint">
                Ends at <output>{calculatedEndTime.displayStr}</output>
              </p>
            </div>

            {durationPreset === 'custom' && (
              <div className="field" id="custom-duration-field">
                <label htmlFor="id_custom_minutes">
                  Custom duration (minutes)
                </label>
                <input
                  id="id_custom_minutes"
                  type="number"
                  min="1"
                  max="1439"
                  value={customMinutes}
                  onChange={(e) => setCustomMinutes(Number(e.target.value))}
                />
              </div>
            )}

            <div className="field">
              <label htmlFor="id_modality">Modality</label>
              <select
                id="id_modality"
                value={modality}
                onChange={(e) => setModality(e.target.value as ModalityChoice)}
              >
                <option value="in_person">In person</option>
                <option value="telehealth">Telehealth</option>
                <option value="telephone">Telephone</option>
              </select>
            </div>

            <div className="field">
              <label htmlFor="id_service_type">Service type</label>
              <select
                id="id_service_type"
                value={serviceType}
                onChange={(e) =>
                  setServiceType(e.target.value as ServiceTypeChoice)
                }
              >
                <option value="individual">Individual psychotherapy</option>
                <option value="family">Family psychotherapy</option>
                <option value="couples">Couples psychotherapy</option>
                <option value="group">Group psychotherapy</option>
              </select>
            </div>

            <div className="field field-diagnosis_description">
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
                Primary diagnosis from the client profile; it can be changed for
                this note.
              </p>
            </div>

            <div className="field field-diagnosis_description">
              <label htmlFor="id_additional_diagnosis_lookup">
                Additional diagnosis (optional)
              </label>
              <input
                id="id_additional_diagnosis_lookup"
                type="text"
                list="diagnosis-options"
                autoComplete="off"
                placeholder="Search code or description"
                value={additionalDiagnosisLookup}
                onChange={(e) =>
                  setAdditionalDiagnosisLookup(e.target.value)
                }
              />
            </div>
          </div>
        </section>

        <datalist id="diagnosis-options">
          {behavioralDiagnoses.map((item) => (
            <option
              key={item.code}
              value={`${item.code} — ${item.description}`}
            />
          ))}
        </datalist>

        {/* Structured Editor Panel */}
        {noteFormat === 'structured' && (
          <div id="structured-editor" className="stack">
            <p className="hint">
              Document only what was assessed or discussed. Blank fields are not
              clinical findings. CPT and symptom changes are clinician-entered,
              not calculated.
            </p>

            {/* Attendance and billing */}
            <section className="card">
              <h2>Attendance and billing</h2>
              <div className="form-grid">
                <div className="field">
                  <label htmlFor="id_attendance">Attendance</label>
                  <select
                    id="id_attendance"
                    value={structuredData.attendance || ''}
                    onChange={(e) =>
                      setStructuredField('attendance', e.target.value)
                    }
                  >
                    <option value="">Select / not documented</option>
                    <option value="Attended">Attended</option>
                    <option value="No-show">No-show</option>
                    <option value="Cancelled">Cancelled</option>
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="id_cpt">
                    CPT code (clinician-entered)
                  </label>
                  <input
                    id="id_cpt"
                    type="text"
                    placeholder="e.g. 90837"
                    value={structuredData.cpt || ''}
                    onChange={(e) => setStructuredField('cpt', e.target.value)}
                  />
                </div>
                <div className="field field-diagnosis_description">
                  <label htmlFor="id_attendance_notes">
                    Attendance / rescheduling details
                  </label>
                  <textarea
                    id="id_attendance_notes"
                    rows={3}
                    value={structuredData.attendance_notes || ''}
                    onChange={(e) =>
                      setStructuredField('attendance_notes', e.target.value)
                    }
                  />
                </div>
              </div>
            </section>

            {/* Topics / themes */}
            <section className="card repeat-group">
              <h2>Topics / themes</h2>
              <div className="repeat-rows">
                {(structuredData.topics || []).map((topic, idx) => (
                  <div key={idx} className="repeat-row">
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        marginBottom: '8px',
                      }}
                    >
                      <strong>{topic.category}</strong>
                      <button
                        type="button"
                        className="link-button delete-link"
                        onClick={() => handleTopicChipToggle(topic.category)}
                      >
                        Remove
                      </button>
                    </div>
                    <label>Discussion / comments</label>
                    <textarea
                      rows={3}
                      value={topic.notes}
                      onChange={(e) => {
                        const newTopics = [...(structuredData.topics || [])];
                        newTopics[idx].notes = e.target.value;
                        setStructuredField('topics', newTopics);
                      }}
                    />
                  </div>
                ))}
              </div>
              <div className="snippets">
                {TOPICS.map((topicName) => {
                  const isSelected = (structuredData.topics || []).some(
                    (t) => t.category === topicName
                  );
                  return (
                    <button
                      key={topicName}
                      type="button"
                      className={`category-chip snippet ${
                        isSelected ? 'selected' : ''
                      }`}
                      aria-pressed={isSelected}
                      onClick={() => handleTopicChipToggle(topicName)}
                    >
                      {isSelected ? `− ${topicName}` : `+ ${topicName}`}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Goals and outcomes */}
            <section className="card repeat-group">
              <h2>Goals and outcomes</h2>
              <div className="repeat-rows">
                {(structuredData.goals || []).map((goalItem, idx) => (
                  <div key={idx} className="repeat-row">
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        marginBottom: '8px',
                      }}
                    >
                      <label>Session goal / objective</label>
                      <button
                        type="button"
                        className="link-button delete-link"
                        onClick={() => removeGoalRow(idx)}
                      >
                        Remove
                      </button>
                    </div>
                    <input
                      type="text"
                      placeholder="e.g. Cognitive restructuring for catastrophizing"
                      value={goalItem.goal}
                      onChange={(e) => {
                        const newGoals = [...(structuredData.goals || [])];
                        newGoals[idx].goal = e.target.value;
                        setStructuredField('goals', newGoals);
                      }}
                    />
                    <label style={{ marginTop: '10px' }}>
                      Outcome / progress
                    </label>
                    <textarea
                      rows={3}
                      placeholder="Observed progress and client application"
                      value={goalItem.outcome}
                      onChange={(e) => {
                        const newGoals = [...(structuredData.goals || [])];
                        newGoals[idx].outcome = e.target.value;
                        setStructuredField('goals', newGoals);
                      }}
                    />
                  </div>
                ))}
              </div>
              <button
                type="button"
                className="button secondary"
                onClick={addGoalRow}
              >
                Add entry
              </button>
            </section>

            {/* Interventions */}
            <section className="card repeat-group">
              <h2>Interventions</h2>
              <div className="repeat-rows">
                {(structuredData.interventions || []).map((item, idx) => (
                  <div key={idx} className="repeat-row">
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        marginBottom: '8px',
                      }}
                    >
                      <strong>{item.category}</strong>
                      <button
                        type="button"
                        className="link-button delete-link"
                        onClick={() =>
                          handleInterventionChipToggle(item.category)
                        }
                      >
                        Remove
                      </button>
                    </div>
                    <label>Intervention details and client response</label>
                    <textarea
                      rows={3}
                      value={item.notes}
                      onChange={(e) => {
                        const newInterventions = [
                          ...(structuredData.interventions || []),
                        ];
                        newInterventions[idx].notes = e.target.value;
                        setStructuredField('interventions', newInterventions);
                      }}
                    />
                  </div>
                ))}
              </div>
              <div className="snippets">
                {INTERVENTIONS.map((catName) => {
                  const isSelected = (
                    structuredData.interventions || []
                  ).some((i) => i.category === catName);
                  return (
                    <button
                      key={catName}
                      type="button"
                      className={`category-chip snippet ${
                        isSelected ? 'selected' : ''
                      }`}
                      aria-pressed={isSelected}
                      onClick={() => handleInterventionChipToggle(catName)}
                    >
                      {isSelected ? `− ${catName}` : `+ ${catName}`}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Symptoms and change */}
            <section className="card repeat-group">
              <h2>Symptoms and change</h2>
              <p>
                Severity: 0 = not a problem, 5 = distressing / limiting, 10 =
                severe distress / disruption. This is not a risk score.
              </p>
              <div className="repeat-rows">
                {(structuredData.symptoms || []).map((symptomItem, idx) => (
                  <div key={idx} className="repeat-row">
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        marginBottom: '8px',
                      }}
                    >
                      <label>Symptom / concern</label>
                      <button
                        type="button"
                        className="link-button delete-link"
                        onClick={() => removeSymptomRow(idx)}
                      >
                        Remove
                      </button>
                    </div>
                    <input
                      type="text"
                      placeholder="e.g. Panic sensations during social interactions"
                      value={symptomItem.symptom}
                      onChange={(e) => {
                        const newSymptoms = [
                          ...(structuredData.symptoms || []),
                        ];
                        newSymptoms[idx].symptom = e.target.value;
                        setStructuredField('symptoms', newSymptoms);
                      }}
                    />
                    <div
                      className="form-grid"
                      style={{ marginTop: '10px' }}
                    >
                      <div className="field">
                        <label>Severity (0–10)</label>
                        <select
                          value={symptomItem.severity}
                          onChange={(e) => {
                            const newSymptoms = [
                              ...(structuredData.symptoms || []),
                            ];
                            newSymptoms[idx].severity = e.target.value;
                            setStructuredField('symptoms', newSymptoms);
                          }}
                        >
                          <option value="">Not assessed</option>
                          {[...Array(11).keys()].map((n) => (
                            <option key={n} value={String(n)}>
                              {n}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="field">
                        <label>Change (clinician assessment)</label>
                        <select
                          value={symptomItem.change}
                          onChange={(e) => {
                            const newSymptoms = [
                              ...(structuredData.symptoms || []),
                            ];
                            newSymptoms[idx].change = e.target.value;
                            setStructuredField('symptoms', newSymptoms);
                          }}
                        >
                          <option value="">Select / not documented</option>
                          <option value="Resolved / absent">
                            Resolved / absent
                          </option>
                          <option value="Much improved">Much improved</option>
                          <option value="Less severe">Less severe</option>
                          <option value="Unchanged">Unchanged</option>
                          <option value="More severe">More severe</option>
                          <option value="Much worse">Much worse</option>
                          <option value="Not assessed">Not assessed</option>
                        </select>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              <button
                type="button"
                className="button secondary"
                onClick={addSymptomRow}
              >
                Add entry
              </button>
            </section>

            {/* Clinical observations */}
            <section className="card">
              <h2>Clinical observations</h2>
              <div className="form-grid">
                <div className="field">
                  <label htmlFor="id_mood">Mood</label>
                  <select
                    id="id_mood"
                    value={structuredData.mood || ''}
                    onChange={(e) => setStructuredField('mood', e.target.value)}
                  >
                    <option value="">Select / not documented</option>
                    <option value="Euthymic">Euthymic</option>
                    <option value="Anxious">Anxious</option>
                    <option value="Depressed">Depressed</option>
                    <option value="Angry">Angry</option>
                    <option value="Elevated">Elevated</option>
                    <option value="Other">Other</option>
                    <option value="Not assessed">Not assessed</option>
                  </select>
                </div>

                <div className="field">
                  <label htmlFor="id_affect">Affect</label>
                  <select
                    id="id_affect"
                    value={structuredData.affect || ''}
                    onChange={(e) =>
                      setStructuredField('affect', e.target.value)
                    }
                  >
                    <option value="">Select / not documented</option>
                    <option value="Appropriate">Appropriate</option>
                    <option value="Intense">Intense</option>
                    <option value="Blunted">Blunted</option>
                    <option value="Incongruent">Incongruent</option>
                    <option value="Labile">Labile</option>
                    <option value="Other">Other</option>
                    <option value="Not assessed">Not assessed</option>
                  </select>
                </div>

                <div className="field field-diagnosis_description">
                  <label htmlFor="id_mental_status">
                    Mental status observations
                  </label>
                  <textarea
                    id="id_mental_status"
                    rows={3}
                    value={structuredData.mental_status || ''}
                    onChange={(e) =>
                      setStructuredField('mental_status', e.target.value)
                    }
                  />
                </div>

                <div className="field">
                  <label htmlFor="id_sleep">Sleep</label>
                  <select
                    id="id_sleep"
                    value={structuredData.sleep || ''}
                    onChange={(e) =>
                      setStructuredField('sleep', e.target.value)
                    }
                  >
                    <option value="">Select / not documented</option>
                    <option value="No concerns reported">
                      No concerns reported
                    </option>
                    <option value="Restless / interrupted">
                      Restless / interrupted
                    </option>
                    <option value="Delayed onset">Delayed onset</option>
                    <option value="Nightmares">Nightmares</option>
                    <option value="Oversleeping">Oversleeping</option>
                    <option value="Other">Other</option>
                    <option value="Not assessed">Not assessed</option>
                  </select>
                </div>

                <div className="field">
                  <label htmlFor="id_participation">Participation</label>
                  <select
                    id="id_participation"
                    value={structuredData.participation || ''}
                    onChange={(e) =>
                      setStructuredField('participation', e.target.value)
                    }
                  >
                    <option value="">Select / not documented</option>
                    <option value="Active">Active</option>
                    <option value="Variable">Variable</option>
                    <option value="Responsive when prompted">
                      Responsive when prompted
                    </option>
                    <option value="Minimal">Minimal</option>
                    <option value="Other">Other</option>
                    <option value="Not assessed">Not assessed</option>
                  </select>
                </div>

                <div className="field field-diagnosis_description">
                  <label htmlFor="id_follow_through">
                    Treatment follow-through and barriers
                  </label>
                  <textarea
                    id="id_follow_through"
                    rows={3}
                    value={structuredData.follow_through || ''}
                    onChange={(e) =>
                      setStructuredField('follow_through', e.target.value)
                    }
                  />
                </div>

                <div className="field field-diagnosis_description">
                  <label htmlFor="id_response">
                    Client response to interventions
                  </label>
                  <textarea
                    id="id_response"
                    rows={3}
                    value={structuredData.response || ''}
                    onChange={(e) =>
                      setStructuredField('response', e.target.value)
                    }
                  />
                  <div className="snippets">
                    {snippetsO.map((snip) => {
                      const isSel = (
                        structuredData.response || ''
                      ).includes(snip.content);
                      return (
                        <button
                          key={snip.id}
                          type="button"
                          className={`snippet ${isSel ? 'selected' : ''}`}
                          onClick={() => {
                            const updated = toggleSnippet(
                              structuredData.response || '',
                              snip.content
                            );
                            setStructuredField('response', updated);
                          }}
                        >
                          {isSel ? `− ${snip.label}` : `+ ${snip.label}`}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="field field-diagnosis_description">
                  <label htmlFor="id_observations">
                    Other observations / functional impact
                  </label>
                  <textarea
                    id="id_observations"
                    rows={3}
                    value={structuredData.observations || ''}
                    onChange={(e) =>
                      setStructuredField('observations', e.target.value)
                    }
                  />
                  <div className="snippets">
                    {snippetsS.map((snip) => {
                      const isSel = (
                        structuredData.observations || ''
                      ).includes(snip.content);
                      return (
                        <button
                          key={snip.id}
                          type="button"
                          className={`snippet ${isSel ? 'selected' : ''}`}
                          onClick={() => {
                            const updated = toggleSnippet(
                              structuredData.observations || '',
                              snip.content
                            );
                            setStructuredField('observations', updated);
                          }}
                        >
                          {isSel ? `− ${snip.label}` : `+ ${snip.label}`}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </section>

            {/* Safety assessment */}
            <section className="card">
              <h2>Safety assessment</h2>
              <div className="form-grid">
                <div className="field field-diagnosis_description">
                  <label htmlFor="id_suicide">
                    Suicide / self-harm assessment and actions
                  </label>
                  <textarea
                    id="id_suicide"
                    rows={3}
                    value={structuredData.suicide || ''}
                    onChange={(e) =>
                      setStructuredField('suicide', e.target.value)
                    }
                  />
                </div>
                <div className="field field-diagnosis_description">
                  <label htmlFor="id_violence">
                    Violence / harm-to-others assessment and actions
                  </label>
                  <textarea
                    id="id_violence"
                    rows={3}
                    value={structuredData.violence || ''}
                    onChange={(e) =>
                      setStructuredField('violence', e.target.value)
                    }
                  />
                </div>
              </div>
            </section>

            {/* Assessment and treatment plan */}
            <section className="card">
              <h2>Assessment and treatment plan</h2>
              <div className="form-grid">
                <div className="field field-diagnosis_description">
                  <label htmlFor="id_clinical_assessment">
                    Clinical assessment and rationale for continued treatment
                  </label>
                  <textarea
                    id="id_clinical_assessment"
                    rows={3}
                    value={structuredData.clinical_assessment || ''}
                    onChange={(e) =>
                      setStructuredField('clinical_assessment', e.target.value)
                    }
                  />
                  <div className="snippets">
                    {snippetsA.map((snip) => {
                      const isSel = (
                        structuredData.clinical_assessment || ''
                      ).includes(snip.content);
                      return (
                        <button
                          key={snip.id}
                          type="button"
                          className={`snippet ${isSel ? 'selected' : ''}`}
                          onClick={() => {
                            const updated = toggleSnippet(
                              structuredData.clinical_assessment || '',
                              snip.content
                            );
                            setStructuredField('clinical_assessment', updated);
                          }}
                        >
                          {isSel ? `− ${snip.label}` : `+ ${snip.label}`}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="field">
                  <label htmlFor="id_diagnosis_change">
                    Diagnosis review
                  </label>
                  <select
                    id="id_diagnosis_change"
                    value={structuredData.diagnosis_change || ''}
                    onChange={(e) =>
                      setStructuredField('diagnosis_change', e.target.value)
                    }
                  >
                    <option value="">Select / not documented</option>
                    <option value="Unchanged">Unchanged</option>
                    <option value="Changed">Changed</option>
                    <option value="Not assessed">Not assessed</option>
                  </select>
                </div>

                <div className="field">
                  <label htmlFor="id_diagnosis_rationale">
                    Diagnosis change details / rationale
                  </label>
                  <textarea
                    id="id_diagnosis_rationale"
                    rows={2}
                    value={structuredData.diagnosis_rationale || ''}
                    onChange={(e) =>
                      setStructuredField(
                        'diagnosis_rationale',
                        e.target.value
                      )
                    }
                  />
                </div>

                <div className="field">
                  <label htmlFor="id_plan_change">
                    Treatment plan review
                  </label>
                  <select
                    id="id_plan_change"
                    value={structuredData.plan_change || ''}
                    onChange={(e) =>
                      setStructuredField('plan_change', e.target.value)
                    }
                  >
                    <option value="">Select / not documented</option>
                    <option value="Unchanged">Unchanged</option>
                    <option value="Changed">Changed</option>
                    <option value="Not assessed">Not assessed</option>
                  </select>
                </div>

                <div className="field">
                  <label htmlFor="id_plan_rationale">
                    Treatment plan / changes and rationale
                  </label>
                  <textarea
                    id="id_plan_rationale"
                    rows={2}
                    value={structuredData.plan_rationale || ''}
                    onChange={(e) =>
                      setStructuredField('plan_rationale', e.target.value)
                    }
                  />
                </div>
              </div>
            </section>

            {/* Follow-up */}
            <section className="card">
              <h2>Follow-up</h2>
              <div className="form-grid">
                <div className="field field-diagnosis_description">
                  <label htmlFor="id_homework">
                    Homework / between-session plan
                  </label>
                  <textarea
                    id="id_homework"
                    rows={3}
                    value={structuredData.homework || ''}
                    onChange={(e) =>
                      setStructuredField('homework', e.target.value)
                    }
                  />
                  <div className="snippets">
                    {snippetsP.map((snip) => {
                      const isSel = (
                        structuredData.homework || ''
                      ).includes(snip.content);
                      return (
                        <button
                          key={snip.id}
                          type="button"
                          className={`snippet ${isSel ? 'selected' : ''}`}
                          onClick={() => {
                            const updated = toggleSnippet(
                              structuredData.homework || '',
                              snip.content
                            );
                            setStructuredField('homework', updated);
                          }}
                        >
                          {isSel ? `− ${snip.label}` : `+ ${snip.label}`}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="field">
                  <label htmlFor="id_next_appointment">
                    Next appointment
                  </label>
                  <input
                    id="id_next_appointment"
                    type="text"
                    placeholder="e.g. Next Tuesday at 2:00 PM"
                    value={structuredData.next_appointment || ''}
                    onChange={(e) =>
                      setStructuredField('next_appointment', e.target.value)
                    }
                  />
                </div>

                <div className="field field-diagnosis_description">
                  <label htmlFor="id_referral">
                    Referral / consultation: to whom and purpose
                  </label>
                  <textarea
                    id="id_referral"
                    rows={2}
                    value={structuredData.referral || ''}
                    onChange={(e) =>
                      setStructuredField('referral', e.target.value)
                    }
                  />
                </div>
              </div>
            </section>
          </div>
        )}

        {/* SOAP Editor Panel */}
        {noteFormat === 'soap' && (
          <div id="soap-editor" className="stack">
            {/* Subjective */}
            <section className="soap-card subject">
              <div className="soap-marker">S</div>
              <div className="soap-body">
                <h2>Subjective</h2>
                <p className="hint">
                  Client-reported concerns, symptoms, and experience.
                </p>
                <textarea
                  id="id_subjective"
                  rows={5}
                  value={subjective}
                  onChange={(e) => setSubjective(e.target.value)}
                />
                <div className="snippets">
                  {snippetsS.map((snip) => {
                    const isSel = subjective.includes(snip.content);
                    return (
                      <button
                        key={snip.id}
                        type="button"
                        className={`snippet ${isSel ? 'selected' : ''}`}
                        onClick={() =>
                          setSubjective((prev) =>
                            toggleSnippet(prev, snip.content)
                          )
                        }
                      >
                        {isSel ? `− ${snip.label}` : `+ ${snip.label}`}
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* Objective */}
            <section className="soap-card objective">
              <div className="soap-marker">O</div>
              <div className="soap-body">
                <h2>Objective</h2>
                <p className="hint">
                  Observable presentation, behavior, and interventions.
                </p>
                <textarea
                  id="id_objective"
                  rows={5}
                  value={objective}
                  onChange={(e) => setObjective(e.target.value)}
                />
                <div className="snippets">
                  {snippetsO.map((snip) => {
                    const isSel = objective.includes(snip.content);
                    return (
                      <button
                        key={snip.id}
                        type="button"
                        className={`snippet ${isSel ? 'selected' : ''}`}
                        onClick={() =>
                          setObjective((prev) =>
                            toggleSnippet(prev, snip.content)
                          )
                        }
                      >
                        {isSel ? `− ${snip.label}` : `+ ${snip.label}`}
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* Assessment */}
            <section className="soap-card assessment">
              <div className="soap-marker">A</div>
              <div className="soap-body">
                <h2>Assessment</h2>
                <p className="hint">
                  Clinical assessment, response, and medical necessity.
                </p>
                <textarea
                  id="id_assessment"
                  rows={5}
                  value={assessment}
                  onChange={(e) => setAssessment(e.target.value)}
                />
                <div className="snippets">
                  {snippetsA.map((snip) => {
                    const isSel = assessment.includes(snip.content);
                    return (
                      <button
                        key={snip.id}
                        type="button"
                        className={`snippet ${isSel ? 'selected' : ''}`}
                        onClick={() =>
                          setAssessment((prev) =>
                            toggleSnippet(prev, snip.content)
                          )
                        }
                      >
                        {isSel ? `− ${snip.label}` : `+ ${snip.label}`}
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* Plan */}
            <section className="soap-card plan">
              <div className="soap-marker">P</div>
              <div className="soap-body">
                <h2>Plan</h2>
                <p className="hint">
                  Next steps, homework, frequency, and follow-up.
                </p>
                <textarea
                  id="id_plan"
                  rows={5}
                  value={plan}
                  onChange={(e) => setPlan(e.target.value)}
                />
                <div className="snippets">
                  {snippetsP.map((snip) => {
                    const isSel = plan.includes(snip.content);
                    return (
                      <button
                        key={snip.id}
                        type="button"
                        className={`snippet ${isSel ? 'selected' : ''}`}
                        onClick={() =>
                          setPlan((prev) => toggleSnippet(prev, snip.content))
                        }
                      >
                        {isSel ? `− ${snip.label}` : `+ ${snip.label}`}
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* Audit support */}
            <section className="card">
              <h2>Audit support</h2>
              <div className="form-grid">
                <div className="field">
                  <label htmlFor="id_treatment_progress">
                    Treatment-plan progress
                  </label>
                  <textarea
                    id="id_treatment_progress"
                    rows={3}
                    value={treatmentProgress}
                    onChange={(e) => setTreatmentProgress(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="id_risk_assessment">Risk assessment</label>
                  <textarea
                    id="id_risk_assessment"
                    rows={3}
                    value={riskAssessment}
                    onChange={(e) => setRiskAssessment(e.target.value)}
                  />
                </div>
              </div>
            </section>
          </div>
        )}

        <div className="sticky-actions">
          <button className="button primary" type="submit">
            Save and preview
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
