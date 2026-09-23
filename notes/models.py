import secrets
import json
from django.db import models
from .crypto import decrypt, encrypt

NOTE_FORMATS = [("soap", "SOAP"), ("structured", "Structured progress note")]


def generate_client_code():
    """Return a non-sequential, low-collision chart identifier."""
    return f"SS-{secrets.token_hex(4).upper()}"

class EncryptedTextField(models.TextField):
    description = "Application-encrypted text"

    def from_db_value(self, value, expression, connection):
        return decrypt(value)

    def to_python(self, value):
        return value

    def get_prep_value(self, value):
        return encrypt(value)


class PracticeProfile(models.Model):
    default_note_format = models.CharField(max_length=20, choices=NOTE_FORMATS, default="structured")
    PALETTE_CHOICES = [
        ("default", "Default"),
        ("dreamland", "Dreamland"),
        ("fiery-ocean", "Fiery Ocean"),
        ("rustic-chic", "Rustic Chic"),
    ]

    palette = models.CharField(max_length=20, choices=PALETTE_CHOICES, default="default")
    practice_name = EncryptedTextField(blank=True)
    address = EncryptedTextField(blank=True)
    phone = EncryptedTextField(blank=True)
    email = EncryptedTextField(blank=True)
    fax = EncryptedTextField(blank=True)
    clinician_name = EncryptedTextField(blank=True)
    credentials = EncryptedTextField(blank=True)
    license_number = EncryptedTextField(blank=True)
    npi = EncryptedTextField(blank=True)

    @classmethod
    def load(cls):
        profile, _ = cls.objects.get_or_create(pk=1)
        return profile

    def save(self, *args, **kwargs):
        self.pk = 1
        super().save(*args, **kwargs)

class Client(models.Model):
    PRONOUN_CHOICES = [
        ("", "Select pronouns"),
        ("she/her", "She / her"),
        ("he/him", "He / him"),
        ("they/them", "They / them"),
        ("use-name", "Use name only"),
        ("other", "Other / ask client"),
        ("not-provided", "Not provided"),
    ]

    client_code = models.CharField(
        max_length=40,
        unique=True,
        editable=False,
        default=generate_client_code,
        help_text="Automatically generated non-identifying chart ID.",
    )
    record_name = EncryptedTextField(blank=True)
    preferred_name = EncryptedTextField(blank=True)
    date_of_birth = EncryptedTextField(blank=True)
    pronouns = EncryptedTextField(blank=True, choices=PRONOUN_CHOICES)
    diagnosis_code = EncryptedTextField(blank=True)
    diagnosis_description = EncryptedTextField(blank=True)
    active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        name = self.record_name or self.preferred_name or "Unnamed client"
        preferred = ""
        if self.preferred_name and self.preferred_name.casefold() != name.casefold():
            preferred = f" ({self.preferred_name})"
        return f"{name}{preferred} — {self.client_code}"

class Snippet(models.Model):
    SECTION_CHOICES = [(x, x) for x in "SOAP"]
    section = models.CharField(max_length=1, choices=SECTION_CHOICES)
    label = models.CharField(max_length=100)
    content = models.TextField()
    active = models.BooleanField(default=True)
    sort_order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["section", "sort_order", "label"]

    def __str__(self):
        return f"{self.section}: {self.label}"

class ProgressNote(models.Model):
    note_format = models.CharField(max_length=20, choices=NOTE_FORMATS, default="soap")
    structured_data = EncryptedTextField(blank=True)

    @property
    def structured_values(self):
        return json.loads(self.structured_data or "{}")

    MODALITY_CHOICES = [
        ("in_person", "In person"),
        ("telehealth", "Telehealth"),
        ("telephone", "Telephone"),
    ]
    SERVICE_CHOICES = [
        ("individual", "Individual psychotherapy"),
        ("family", "Family psychotherapy"),
        ("couples", "Couples psychotherapy"),
        ("group", "Group psychotherapy"),
    ]
    STATUS_CHOICES = [("draft", "Draft"), ("printed", "Printed")]

    client = models.ForeignKey(Client, on_delete=models.PROTECT, related_name="notes")
    service_date = models.DateField()
    start_time = models.TimeField()
    end_time = models.TimeField()
    modality = models.CharField(max_length=20, choices=MODALITY_CHOICES)
    service_type = models.CharField(max_length=20, choices=SERVICE_CHOICES)
    diagnosis_code = EncryptedTextField()
    diagnosis_description = EncryptedTextField(blank=True)
    additional_diagnosis_code = EncryptedTextField(blank=True)
    additional_diagnosis_description = EncryptedTextField(blank=True)
    subjective = EncryptedTextField()
    objective = EncryptedTextField()
    assessment = EncryptedTextField()
    plan = EncryptedTextField()
    treatment_progress = EncryptedTextField(blank=True)
    risk_assessment = EncryptedTextField(blank=True)
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default="draft")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    printed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-service_date", "-start_time"]

    @property
    def duration_minutes(self):
        from datetime import datetime, timedelta
        start = datetime.combine(self.service_date, self.start_time)
        end = datetime.combine(self.service_date, self.end_time)
        if end < start:
            end += timedelta(days=1)
        return int((end - start).total_seconds() // 60)
