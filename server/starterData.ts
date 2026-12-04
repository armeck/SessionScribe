import fs from 'node:fs';
import path from 'node:path';
import type { SectionCode } from '../src/types.ts';

export interface StarterSnippet {
  section: SectionCode;
  label: string;
  content: string;
  sort_order: number;
}

export const DEFAULT_SNIPPETS: StarterSnippet[] = [
  // Subjective
  { section: 'S', label: 'Reports improvement', content: 'Client reports improvement in symptoms since the previous session.', sort_order: 0 },
  { section: 'S', label: 'Reports ongoing symptoms', content: 'Client reports continued symptoms affecting daily functioning.', sort_order: 1 },
  { section: 'S', label: 'Symptoms unchanged', content: 'Client reports symptoms have remained generally unchanged since the previous session.', sort_order: 2 },
  { section: 'S', label: 'Increased stress', content: 'Client reports increased stress associated with recent situational demands.', sort_order: 3 },
  { section: 'S', label: 'Reduced distress', content: 'Client reports reduced emotional distress and improved ability to manage current stressors.', sort_order: 4 },
  { section: 'S', label: 'Sleep difficulty', content: 'Client reports difficulty with sleep that is contributing to daytime distress or impairment.', sort_order: 5 },
  { section: 'S', label: 'Relationship concerns', content: 'Client discussed interpersonal concerns and their effect on mood and functioning.', sort_order: 6 },
  { section: 'S', label: 'Coping skills helpful', content: 'Client reports using previously discussed coping strategies with perceived benefit.', sort_order: 7 },
  { section: 'S', label: 'Coping skills difficult', content: 'Client reports difficulty consistently applying previously discussed coping strategies.', sort_order: 8 },
  { section: 'S', label: 'Motivated for change', content: 'Client expresses motivation to continue working toward established treatment goals.', sort_order: 9 },
  { section: 'S', label: 'Ambivalence', content: 'Client expresses ambivalence regarding change and explored factors contributing to that ambivalence.', sort_order: 10 },
  { section: 'S', label: 'Functional impact', content: 'Client reports symptoms are affecting functioning in important areas of daily life.', sort_order: 11 },

  // Objective
  { section: 'O', label: 'Alert and oriented', content: 'Client was alert and oriented to person, place, time, and situation.', sort_order: 12 },
  { section: 'O', label: 'Engaged', content: 'Client was attentive, cooperative, and actively engaged throughout the session.', sort_order: 13 },
  { section: 'O', label: 'Mood congruent', content: 'Observed affect was congruent with the mood and content described during the session.', sort_order: 14 },
  { section: 'O', label: 'Appropriate appearance', content: "Client's appearance and behavior were appropriate to the setting.", sort_order: 15 },
  { section: 'O', label: 'Clear speech', content: 'Speech was clear, coherent, and within expected limits for rate and volume.', sort_order: 16 },
  { section: 'O', label: 'Logical thought process', content: 'Thought process appeared logical, organized, and goal directed.', sort_order: 17 },
  { section: 'O', label: 'Reflective listening', content: 'Therapist used reflective listening, validation, and open-ended questions to support exploration.', sort_order: 18 },
  { section: 'O', label: 'CBT intervention', content: 'Therapist used cognitive-behavioral interventions to identify and examine patterns in thoughts, emotions, and behavior.', sort_order: 19 },
  { section: 'O', label: 'Psychoeducation', content: "Therapist provided psychoeducation relevant to the client's presenting concerns and treatment goals.", sort_order: 20 },
  { section: 'O', label: 'Grounding practice', content: 'Therapist guided the client in practicing grounding and present-focused regulation skills.', sort_order: 21 },
  { section: 'O', label: 'Problem solving', content: 'Therapist facilitated structured problem solving and exploration of available choices.', sort_order: 22 },
  { section: 'O', label: 'Strengths based', content: 'Therapist used a strengths-based approach to identify existing resources and effective coping responses.', sort_order: 23 },
  { section: 'O', label: 'Motivational interviewing', content: 'Therapist used motivational interviewing strategies to explore readiness, values, and barriers to change.', sort_order: 24 },
  { section: 'O', label: 'Treatment goals reviewed', content: 'Therapist and client reviewed current treatment goals and their relevance to present concerns.', sort_order: 25 },

  // Assessment
  { section: 'A', label: 'Progressing', content: 'Client is making progress toward established treatment goals.', sort_order: 26 },
  { section: 'A', label: 'Limited progress', content: 'Client demonstrates limited progress toward established treatment goals at this time.', sort_order: 27 },
  { section: 'A', label: 'Maintaining gains', content: 'Client appears to be maintaining previously achieved gains and applying skills with increasing consistency.', sort_order: 28 },
  { section: 'A', label: 'Symptoms improving', content: 'Current presentation and client report indicate improvement in targeted symptoms.', sort_order: 29 },
  { section: 'A', label: 'Symptoms persist', content: 'Targeted symptoms remain present and continue to support the need for ongoing treatment.', sort_order: 30 },
  { section: 'A', label: 'Symptoms intensified', content: 'Client reports increased symptom intensity with associated impact on current functioning.', sort_order: 31 },
  { section: 'A', label: 'Insight increased', content: 'Client demonstrated increased insight into patterns contributing to current concerns.', sort_order: 32 },
  { section: 'A', label: 'Skill acquisition', content: 'Client demonstrated developing ability to understand and apply the skills addressed in treatment.', sort_order: 33 },
  { section: 'A', label: 'Responded positively', content: 'Client responded positively to the interventions used and participated in identifying next steps.', sort_order: 34 },
  { section: 'A', label: 'Ongoing medical necessity', content: 'Ongoing treatment remains clinically indicated due to continued symptoms and functional impact.', sort_order: 35 },
  { section: 'A', label: 'Goal remains appropriate', content: "The current treatment goal remains appropriate based on the client's presentation and reported needs.", sort_order: 36 },
  { section: 'A', label: 'Goal requires revision', content: 'Current presentation suggests that the treatment goal or intervention approach may require revision.', sort_order: 37 },

  // Plan
  { section: 'P', label: 'Continue plan', content: 'Continue treatment according to the current treatment plan.', sort_order: 38 },
  { section: 'P', label: 'Practice skills', content: 'Client will practice the skills discussed before the next scheduled session.', sort_order: 39 },
  { section: 'P', label: 'Continue weekly', content: 'Continue individual psychotherapy on a weekly basis.', sort_order: 40 },
  { section: 'P', label: 'Continue biweekly', content: 'Continue individual psychotherapy on a biweekly basis.', sort_order: 41 },
  { section: 'P', label: 'Review progress', content: 'Review progress toward treatment goals during the next scheduled session.', sort_order: 42 },
  { section: 'P', label: 'Monitor symptoms', content: 'Continue to monitor symptom frequency, intensity, and effect on functioning.', sort_order: 43 },
  { section: 'P', label: 'Track triggers', content: 'Client will observe and record relevant triggers, responses, and coping efforts before the next session.', sort_order: 44 },
  { section: 'P', label: 'Use grounding', content: 'Client will practice selected grounding or regulation strategies between sessions.', sort_order: 45 },
  { section: 'P', label: 'Behavioral activation', content: 'Client will complete the agreed-upon behavioral activation step before the next session.', sort_order: 46 },
  { section: 'P', label: 'Communication practice', content: 'Client will practice the communication strategy developed during the session.', sort_order: 47 },
  { section: 'P', label: 'Update treatment plan', content: 'Therapist and client will review and update the treatment plan at the next appropriate interval.', sort_order: 48 },
  { section: 'P', label: 'Coordinate care', content: 'Coordinate with other authorized providers as clinically appropriate and consistent with client consent.', sort_order: 49 },
  { section: 'P', label: 'Follow up as scheduled', content: 'Client will return for the next appointment as scheduled.', sort_order: 50 },
  { section: 'P', label: 'Earlier follow-up', content: 'Client was encouraged to contact the practice regarding an earlier appointment if clinically needed.', sort_order: 51 },
];

const SAMPLE_NAMES: Array<[string, string, string]> = [
  ['Avery', 'Brook', 'Ave'],
  ['Jordan', 'Vale', 'Jordy'],
  ['Morgan', 'Reed', ''],
  ['Cameron', 'Lake', 'Cam'],
  ['Riley', 'Meadow', ''],
  ['Taylor', 'Wren', 'Tay'],
  ['Casey', 'Ash', ''],
  ['Alexandra', 'Birch', 'Alex'],
  ['Benjamin', 'Cove', 'Ben'],
  ['Samantha', 'Glen', 'Sam'],
  ['Elliot', 'Pine', ''],
  ['Gabrielle', 'Dale', 'Gabby'],
  ['Nathaniel', 'Fern', 'Nate'],
  ['Quinn', 'Harbor', ''],
  ['Josephine', 'Rowan', 'Jo'],
  ['Theodore', 'Willow', 'Theo'],
  ['Skyler', 'Hill', 'Sky'],
  ['Emerson', 'Field', 'Em'],
  ['Dakota', 'Wood', ''],
  ['Jamie', 'Stone', ''],
  ['Robin', 'Marsh', ''],
  ['Parker', 'Elm', ''],
  ['Finley', 'Shore', 'Finn'],
  ['Reese', 'Bluff', ''],
  ['Charlie', 'Hollow', ''],
];

interface DiagnosisItem {
  code: string;
  description: string;
}

let cachedDiagnosesMap: Map<string, string> | null = null;

function getDiagnosisMap(): Map<string, string> {
  if (cachedDiagnosesMap) return cachedDiagnosesMap;
  const map = new Map<string, string>();
  try {
    const jsonPath = path.resolve(process.cwd(), 'src', 'data', 'icd10cm_behavioral_2026.json');
    const items = JSON.parse(fs.readFileSync(jsonPath, 'utf8')) as DiagnosisItem[];
    for (const item of items) {
      map.set(item.code, item.description);
    }
  } catch {
    // Fallback if resource missing
  }
  cachedDiagnosesMap = map;
  return map;
}

export function buildSampleClients() {
  const descriptions = getDiagnosisMap();
  const codes = ['F41.1', 'F32.0', 'F43.23', 'F43.21', 'F40.10', 'F43.10', 'F90.0', 'Z63.0', ''];
  const pronouns = ['she/her', 'he/him', 'they/them', 'use-name', 'not-provided'] as const;

  return SAMPLE_NAMES.map(([first, last, nickname], index) => {
    const code = codes[index % codes.length];
    const year = 1955 + index * 2;
    const month = String((index % 12) + 1).padStart(2, '0');
    const day = String((index % 27) + 1).padStart(2, '0');
    return {
      client_code: `DEMO-${String(index + 1).padStart(3, '0')}`,
      record_name: `${first} ${last} [SAMPLE]`,
      preferred_name: nickname,
      date_of_birth: `${year}-${month}-${day}`,
      pronouns: pronouns[index % pronouns.length],
      diagnosis_code: code,
      diagnosis_description: code ? descriptions.get(code) || '' : '',
      active: true,
    };
  });
}
