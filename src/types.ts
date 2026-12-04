export type NoteFormat = 'soap' | 'structured';

export type Palette = 'default' | 'dreamland' | 'fiery-ocean' | 'rustic-chic';

export type Theme = 'auto' | 'light' | 'dark';

export type PronounChoice =
  | ''
  | 'she/her'
  | 'he/him'
  | 'they/them'
  | 'use-name'
  | 'other'
  | 'not-provided';

export type ModalityChoice = 'in_person' | 'telehealth' | 'telephone';

export type ServiceTypeChoice = 'individual' | 'family' | 'couples' | 'group';

export type SectionCode = 'S' | 'O' | 'A' | 'P';

export interface PracticeProfile {
  default_note_format: NoteFormat;
  palette: Palette;
  practice_name: string;
  address: string;
  phone: string;
  email: string;
  fax: string;
  clinician_name: string;
  credentials: string;
  license_number: string;
  npi: string;
}

export interface Client {
  id: string;
  client_code: string;
  record_name: string;
  preferred_name: string;
  date_of_birth: string;
  pronouns: PronounChoice;
  diagnosis_code: string;
  diagnosis_description: string;
  active: boolean;
  created_at: string;
}

export interface Snippet {
  id: string;
  section: SectionCode;
  label: string;
  content: string;
  active: boolean;
  sort_order: number;
}

export interface StructuredRowTopic {
  category: string;
  notes: string;
}

export interface StructuredRowGoal {
  goal: string;
  outcome: string;
}

export interface StructuredRowIntervention {
  category: string;
  notes: string;
}

export interface StructuredRowSymptom {
  symptom: string;
  severity: string;
  change: string;
}

export interface StructuredValues {
  attendance?: string;
  cpt?: string;
  attendance_notes?: string;
  mood?: string;
  affect?: string;
  mental_status?: string;
  sleep?: string;
  participation?: string;
  follow_through?: string;
  response?: string;
  observations?: string;
  suicide?: string;
  violence?: string;
  clinical_assessment?: string;
  diagnosis_change?: string;
  diagnosis_rationale?: string;
  plan_change?: string;
  plan_rationale?: string;
  homework?: string;
  next_appointment?: string;
  referral?: string;
  topics?: StructuredRowTopic[];
  goals?: StructuredRowGoal[];
  interventions?: StructuredRowIntervention[];
  symptoms?: StructuredRowSymptom[];
}

export interface ProgressNote {
  id: string;
  client_id: string;
  note_format: NoteFormat;
  service_date: string;
  start_time: string;
  end_time: string;
  duration_minutes: number;
  modality: ModalityChoice;
  service_type: ServiceTypeChoice;
  diagnosis_code: string;
  diagnosis_description: string;
  additional_diagnosis_code?: string;
  additional_diagnosis_description?: string;
  subjective: string;
  objective: string;
  assessment: string;
  plan: string;
  treatment_progress: string;
  risk_assessment: string;
  structured_data: StructuredValues;
  status: 'draft' | 'printed';
  created_at: string;
  updated_at: string;
  printed_at?: string;
}
