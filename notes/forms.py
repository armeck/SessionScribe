from django import forms
from .models import Client, ProgressNote, Snippet

ICD10_BEHAVIORAL = [
    ("", "Select a diagnosis"),
    ("F32.0", "F32.0 — Major depressive disorder, single episode, mild"),
    ("F32.1", "F32.1 — Major depressive disorder, single episode, moderate"),
    ("F32.2", "F32.2 — Major depressive disorder, single episode, severe without psychotic features"),
    ("F33.0", "F33.0 — Major depressive disorder, recurrent, mild"),
    ("F33.1", "F33.1 — Major depressive disorder, recurrent, moderate"),
    ("F41.0", "F41.0 — Panic disorder"),
    ("F41.1", "F41.1 — Generalized anxiety disorder"),
    ("F43.10", "F43.10 — Post-traumatic stress disorder, unspecified"),
    ("F43.21", "F43.21 — Adjustment disorder with depressed mood"),
    ("F43.22", "F43.22 — Adjustment disorder with anxiety"),
    ("F43.23", "F43.23 — Adjustment disorder with mixed anxiety and depressed mood"),
    ("Z63.0", "Z63.0 — Problems in relationship with spouse or partner"),
    ("OTHER", "Other — enter manually"),
]

class ClientForm(forms.ModelForm):
    record_name = forms.CharField(required=True, label="Full record name")
    date_of_birth = forms.DateField(required=False, label="Date of birth", widget=forms.DateInput(attrs={"type": "date"}))
    diagnosis_picker = forms.ChoiceField(choices=ICD10_BEHAVIORAL, required=False, label="Common diagnosis")

    class Meta:
        model = Client
        fields = ["record_name", "preferred_name", "date_of_birth", "pronouns", "diagnosis_code", "diagnosis_description", "active"]

class ProgressNoteForm(forms.ModelForm):
    class Meta:
        model = ProgressNote
        fields = [
            "client", "service_date", "start_time", "end_time", "modality", "service_type",
            "diagnosis_code", "diagnosis_description", "subjective", "objective", "assessment",
            "plan", "treatment_progress", "risk_assessment",
        ]
        widgets = {
            "service_date": forms.DateInput(attrs={"type": "date"}),
            "start_time": forms.TimeInput(attrs={"type": "time"}),
            "end_time": forms.TimeInput(attrs={"type": "time"}),
            "subjective": forms.Textarea(attrs={"rows": 5, "data-section": "S"}),
            "objective": forms.Textarea(attrs={"rows": 5, "data-section": "O"}),
            "assessment": forms.Textarea(attrs={"rows": 5, "data-section": "A"}),
            "plan": forms.Textarea(attrs={"rows": 5, "data-section": "P"}),
            "treatment_progress": forms.Textarea(attrs={"rows": 3}),
            "risk_assessment": forms.Textarea(attrs={"rows": 3}),
        }

    def clean(self):
        cleaned = super().clean()
        start, end = cleaned.get("start_time"), cleaned.get("end_time")
        if start and end and start == end:
            self.add_error("end_time", "End time must differ from start time.")
        return cleaned

class SnippetForm(forms.ModelForm):
    class Meta:
        model = Snippet
        fields = ["section", "label", "content", "active", "sort_order"]
