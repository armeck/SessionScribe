from datetime import datetime, timedelta
from django import forms
from .icd10 import diagnosis_label, parse_diagnosis
from .models import Client, PracticeProfile, ProgressNote, Snippet


class PracticeProfileForm(forms.ModelForm):
    email = forms.EmailField(required=False)

    class Meta:
        model = PracticeProfile
        fields = [
            "palette", "default_note_format", "practice_name", "address", "phone", "email", "fax", "clinician_name",
            "credentials", "license_number", "npi",
        ]
        labels = {
            "practice_name": "Practice name",
            "clinician_name": "Clinician name",
            "license_number": "License number",
            "npi": "NPI (optional)",
            "fax": "Fax (optional)",
        }
        widgets = {
            "practice_name": forms.TextInput(),
            "address": forms.Textarea(attrs={"rows": 3, "placeholder": "Street address\nCity, State ZIP"}),
            "phone": forms.TextInput(attrs={"type": "tel"}),
            "email": forms.EmailInput(),
            "fax": forms.TextInput(attrs={"type": "tel"}),
            "clinician_name": forms.TextInput(),
            "credentials": forms.TextInput(attrs={"placeholder": "LPC"}),
            "license_number": forms.TextInput(),
            "npi": forms.TextInput(attrs={"inputmode": "numeric"}),
        }

class ClientForm(forms.ModelForm):
    first_name = forms.CharField(required=True, label="First name", max_length=100)
    last_name = forms.CharField(required=True, label="Last name", max_length=100)
    record_name = forms.CharField(required=False, widget=forms.HiddenInput())
    preferred_name = forms.CharField(required=False, label="Preferred name", max_length=80, widget=forms.TextInput(attrs={"placeholder": "Nickname"}))
    date_of_birth = forms.DateField(required=False, label="Date of birth", widget=forms.DateInput(attrs={"type": "date"}))
    diagnosis_lookup = forms.CharField(
        required=False,
        label="Primary diagnosis",
        widget=forms.TextInput(attrs={"list": "diagnosis-options", "autocomplete": "off", "placeholder": "Search code or description"}),
    )
    diagnosis_code = forms.CharField(required=False, widget=forms.HiddenInput())
    diagnosis_description = forms.CharField(required=False, widget=forms.HiddenInput())

    class Meta:
        model = Client
        fields = ["record_name", "preferred_name", "date_of_birth", "pronouns", "diagnosis_code", "diagnosis_description", "active"]

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        if self.instance and self.instance.pk:
            first, separator, last = self.instance.record_name.strip().partition(" ")
            self.fields["first_name"].initial = first
            self.fields["last_name"].initial = last if separator else ""
            self.fields["diagnosis_lookup"].initial = diagnosis_label(
                self.instance.diagnosis_code, self.instance.diagnosis_description
            )

    def clean(self):
        cleaned = super().clean()
        cleaned["record_name"] = f'{cleaned.get("first_name", "").strip()} {cleaned.get("last_name", "").strip()}'.strip()
        code, description = parse_diagnosis(cleaned.get("diagnosis_lookup"))
        cleaned["diagnosis_code"] = code
        cleaned["diagnosis_description"] = description
        return cleaned

class ProgressNoteForm(forms.ModelForm):
    DURATION_CHOICES = [("30", "30 minutes"), ("60", "1 hour"), ("90", "1.5 hours"), ("custom", "Custom minutes")]
    duration_minutes = forms.ChoiceField(choices=DURATION_CHOICES, initial="60", label="Duration")
    custom_minutes = forms.IntegerField(required=False, min_value=1, max_value=1439, label="Custom duration (minutes)")
    end_time = forms.TimeField(required=False, widget=forms.HiddenInput())
    diagnosis_lookup = forms.CharField(
        label="Primary diagnosis",
        widget=forms.TextInput(attrs={"list": "diagnosis-options", "autocomplete": "off", "placeholder": "Search code or description"}),
    )
    diagnosis_code = forms.CharField(required=False, widget=forms.HiddenInput())
    diagnosis_description = forms.CharField(required=False, widget=forms.HiddenInput())
    additional_diagnosis_lookup = forms.CharField(
        required=False,
        label="Additional diagnosis (optional)",
        widget=forms.TextInput(attrs={"list": "diagnosis-options", "autocomplete": "off", "placeholder": "Search code or description"}),
    )
    additional_diagnosis_code = forms.CharField(required=False, widget=forms.HiddenInput())
    additional_diagnosis_description = forms.CharField(required=False, widget=forms.HiddenInput())

    class Meta:
        model = ProgressNote
        fields = [
            "note_format", "client", "service_date", "start_time", "end_time", "modality", "service_type",
            "diagnosis_code", "diagnosis_description", "additional_diagnosis_code", "additional_diagnosis_description", "subjective", "objective", "assessment",
            "plan", "treatment_progress", "risk_assessment",
        ]
        widgets = {
            "service_date": forms.DateInput(attrs={"type": "date"}),
            "start_time": forms.TimeInput(attrs={"type": "time"}),
            "subjective": forms.Textarea(attrs={"rows": 5, "data-section": "S"}),
            "objective": forms.Textarea(attrs={"rows": 5, "data-section": "O"}),
            "assessment": forms.Textarea(attrs={"rows": 5, "data-section": "A"}),
            "plan": forms.Textarea(attrs={"rows": 5, "data-section": "P"}),
            "treatment_progress": forms.Textarea(attrs={"rows": 3}),
            "risk_assessment": forms.Textarea(attrs={"rows": 3}),
        }

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        from django.db.models import Q
        self.fields["client"].queryset = Client.objects.filter(Q(active=True) | Q(pk=self.instance.client_id))
        if self.instance.pk:
            self.fields["note_format"].disabled = True
        mode = self.instance.note_format if self.instance.pk else (self.data.get("note_format") if self.is_bound else self.initial.get("note_format", "soap"))
        if mode == "structured":
            for name in ("subjective", "objective", "assessment", "plan"):
                self.fields[name].required = False
        code = self.initial.get("diagnosis_code") or getattr(self.instance, "diagnosis_code", "")
        description = self.initial.get("diagnosis_description") or getattr(self.instance, "diagnosis_description", "")
        self.fields["diagnosis_lookup"].initial = diagnosis_label(code, description)
        additional_code = getattr(self.instance, "additional_diagnosis_code", "")
        additional_description = getattr(self.instance, "additional_diagnosis_description", "")
        self.fields["additional_diagnosis_lookup"].initial = diagnosis_label(additional_code, additional_description)
        if self.instance and self.instance.pk and self.instance.start_time and self.instance.end_time:
            start = datetime.combine(self.instance.service_date, self.instance.start_time)
            end = datetime.combine(self.instance.service_date, self.instance.end_time)
            if end < start:
                end += timedelta(days=1)
            minutes = int((end - start).total_seconds() // 60)
            if str(minutes) in dict(self.DURATION_CHOICES):
                self.fields["duration_minutes"].initial = str(minutes)
            else:
                self.fields["duration_minutes"].initial = "custom"
                self.fields["custom_minutes"].initial = minutes

    def clean(self):
        cleaned = super().clean()
        start = cleaned.get("start_time")
        duration = cleaned.get("duration_minutes")
        if duration == "custom":
            duration = cleaned.get("custom_minutes")
            if not duration:
                self.add_error("custom_minutes", "Enter the actual session duration.")
        if start and duration:
            start_dt = datetime.combine(cleaned.get("service_date") or datetime.today().date(), start)
            cleaned["end_time"] = (start_dt + timedelta(minutes=int(duration))).time()
        code, description = parse_diagnosis(cleaned.get("diagnosis_lookup"))
        if not code:
            self.add_error("diagnosis_lookup", "Select or enter a diagnosis code.")
        cleaned["diagnosis_code"] = code
        cleaned["diagnosis_description"] = description
        additional_code, additional_description = parse_diagnosis(cleaned.get("additional_diagnosis_lookup"))
        cleaned["additional_diagnosis_code"] = additional_code
        cleaned["additional_diagnosis_description"] = additional_description
        return cleaned

class SnippetForm(forms.ModelForm):
    class Meta:
        model = Snippet
        fields = ["section", "label", "content", "active", "sort_order"]
