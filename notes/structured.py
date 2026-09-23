"""Clinician-entered documentation only: no inferred findings or risk scoring."""
from django import forms
from django.forms import formset_factory


def narrative(label):
    return forms.CharField(label=label, required=False, max_length=20000, widget=forms.Textarea(attrs={"rows": 3}))


def choice(label, options):
    return forms.ChoiceField(label=label, required=False, choices=[("", "Select / not documented")] + [(s, s) for s in options])


TOPICS = ["Homework", "Relationships", "Stressors", "Identity / role", "Work", "Alcohol / drugs", "Family of origin", "Sexual concerns", "Parenting", "Other"]
INTERVENTIONS = ["Insight-oriented", "Behavioral", "Cognitive", "Homework assigned", "Family", "Relationship", "Problem solving", "Supportive", "Other"]

GROUPS = [
    ("Attendance and billing", {
        "attendance": choice("Attendance", ["Attended", "No-show", "Cancelled"]),
        "cpt": forms.CharField(label="CPT code (clinician-entered)", required=False, max_length=30),
        "attendance_notes": narrative("Attendance / rescheduling details"),
    }),
    ("Clinical observations", {
        "mood": choice("Mood", ["Euthymic", "Anxious", "Depressed", "Angry", "Elevated", "Other", "Not assessed"]),
        "affect": choice("Affect", ["Appropriate", "Intense", "Blunted", "Incongruent", "Labile", "Other", "Not assessed"]),
        "mental_status": narrative("Mental status observations"),
        "sleep": choice("Sleep", ["No concerns reported", "Restless / interrupted", "Delayed onset", "Nightmares", "Oversleeping", "Other", "Not assessed"]),
        "participation": choice("Participation", ["Active", "Variable", "Responsive when prompted", "Minimal", "Other", "Not assessed"]),
        "follow_through": narrative("Treatment follow-through and barriers"),
        "response": narrative("Client response to interventions"),
        "observations": narrative("Other observations / functional impact"),
    }),
    ("Safety assessment", {
        "suicide": narrative("Suicide / self-harm assessment and actions"),
        "violence": narrative("Violence / harm-to-others assessment and actions"),
    }),
    ("Assessment and treatment plan", {
        "clinical_assessment": narrative("Clinical assessment and rationale for continued treatment"),
        "diagnosis_change": choice("Diagnosis review", ["Unchanged", "Changed", "Not assessed"]),
        "diagnosis_rationale": narrative("Diagnosis change details / rationale"),
        "plan_change": choice("Treatment plan review", ["Unchanged", "Changed", "Not assessed"]),
        "plan_rationale": narrative("Treatment plan / changes and rationale"),
    }),
    ("Follow-up", {
        "homework": narrative("Homework / between-session plan"),
        "next_appointment": forms.CharField(label="Next appointment", required=False, max_length=200),
        "referral": narrative("Referral / consultation: to whom and purpose"),
    }),
]


class StructuredForm(forms.Form):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        import copy
        for _, fields in GROUPS:
            self.fields.update(copy.deepcopy(fields))

    @property
    def sections(self):
        return [(title, [self[name] for name in fields]) for title, fields in GROUPS]

    def clean(self):
        data = super().clean()
        for status, details in [("diagnosis_change", "diagnosis_rationale"), ("plan_change", "plan_rationale")]:
            if data.get(status) == "Changed" and not data.get(details):
                self.add_error(details, "Describe the change and its rationale.")
        return data


class GoalForm(forms.Form):
    goal = forms.CharField(label="Session goal / objective", max_length=2000)
    outcome = narrative("Outcome / progress")


class SymptomForm(forms.Form):
    symptom = forms.CharField(label="Symptom / concern", max_length=500)
    severity = forms.TypedChoiceField(label="Severity (0–10)", required=False, coerce=int, empty_value=None,
                                     choices=[("", "Not assessed")] + [(i, str(i)) for i in range(11)])
    change = choice("Change (clinician assessment)", ["Resolved / absent", "Much improved", "Less severe", "Unchanged", "More severe", "Much worse", "Not assessed"])


class TopicForm(forms.Form):
    category = forms.ChoiceField(choices=[(s, s) for s in TOPICS])
    notes = narrative("Discussion / comments")


class InterventionForm(forms.Form):
    category = forms.ChoiceField(choices=[(s, s) for s in INTERVENTIONS])
    notes = narrative("Intervention details and client response")


ROW_GROUPS = [("topics", "Topics / themes", TopicForm), ("goals", "Goals and outcomes", GoalForm),
              ("interventions", "Interventions", InterventionForm), ("symptoms", "Symptoms and change", SymptomForm)]


def row_formsets(data=None, initial=None):
    initial = initial or {}
    return [(key, title, formset_factory(form, extra=0, can_delete=True, max_num=50, validate_max=True, absolute_max=60)(
        data, prefix=key, initial=initial.get(key, []))) for key, title, form in ROW_GROUPS]


def print_sections(values):
    sections = []
    for key, title, form in ROW_GROUPS:
        rows = []
        for row in values.get(key, []):
            for name, field in form.base_fields.items():
                value = row.get(name)
                if value is not None and value != "":
                    rows.append((field.label or name.capitalize(), str(value)))
            rows.append(("", ""))
        if rows:
            sections.append((title, rows))
    for title, fields in GROUPS:
        rows = [(field.label, str(values[name])) for name, field in fields.items() if values.get(name) not in (None, "")]
        if rows:
            if title == "Attendance and billing":
                sections.insert(0, (title, rows))
            else:
                sections.append((title, rows))
    return sections
