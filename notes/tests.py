from datetime import date, time
from django.contrib.auth import get_user_model
from django.test import TestCase, override_settings
from django.urls import reverse
from cryptography.fernet import Fernet
from .models import Client, PracticeProfile, ProgressNote, Snippet

TEST_KEY = Fernet.generate_key().decode()

@override_settings(FIELD_ENCRYPTION_KEY=TEST_KEY)
class SessionScribeTests(TestCase):
    def setUp(self):
        self.user = get_user_model().objects.create_user("clinician", password="a-secure-test-password")
        self.client.force_login(self.user)
        self.person = Client.objects.create(record_name="Jordan Taylor", preferred_name="Jordan", pronouns="they/them", diagnosis_code="F41.1")

    def make_note(self):
        return ProgressNote.objects.create(
            client=self.person, service_date=date(2026, 9, 22), start_time=time(10), end_time=time(10, 53),
            modality="in_person", service_type="individual", diagnosis_code="F41.1",
            subjective="Client report", objective="Observation", assessment="Assessment", plan="Plan",
        )

    def test_sensitive_values_are_encrypted_at_rest(self):
        with self.connection.cursor() as cursor:
            cursor.execute("SELECT preferred_name FROM notes_client WHERE id = %s", [self.person.pk])
            raw = cursor.fetchone()[0]
        self.assertNotIn("Jordan", raw)
        self.assertEqual(Client.objects.get(pk=self.person.pk).preferred_name, "Jordan")

    @property
    def connection(self):
        from django.db import connection
        return connection

    def test_note_duration(self):
        self.assertEqual(self.make_note().duration_minutes, 53)

    def test_note_form_generates_end_time_from_duration(self):
        from .forms import ProgressNoteForm
        data = {
            "client": self.person.pk, "service_date": "2026-09-22", "start_time": "23:45",
            "duration_minutes": "90", "modality": "in_person", "service_type": "individual",
            "diagnosis_lookup": "F41.1 — Generalized anxiety disorder",
            "subjective": "Client report", "objective": "Observation", "assessment": "Assessment", "plan": "Plan",
        }
        form = ProgressNoteForm(data=data)
        self.assertTrue(form.is_valid(), form.errors)
        self.assertEqual(form.cleaned_data["end_time"], time(1, 15))
        note = form.save()
        self.assertEqual(note.duration_minutes, 90)
        self.assertEqual(note.diagnosis_code, "F41.1")
        self.assertEqual(note.diagnosis_description, "Generalized anxiety disorder")

    def test_note_form_saves_optional_additional_diagnosis(self):
        from .forms import ProgressNoteForm
        data = {
            "client": self.person.pk, "service_date": "2026-09-22", "start_time": "10:00",
            "duration_minutes": "60", "modality": "in_person", "service_type": "individual",
            "diagnosis_lookup": "F41.1 — Generalized anxiety disorder",
            "additional_diagnosis_lookup": "Z63.0 — Problems in relationship with spouse or partner",
            "subjective": "Client report", "objective": "Observation", "assessment": "Assessment", "plan": "Plan",
        }
        form = ProgressNoteForm(data=data)
        self.assertTrue(form.is_valid(), form.errors)
        note = form.save()
        self.assertEqual(note.additional_diagnosis_code, "Z63.0")

    def test_diagnosis_list_contains_behavioral_and_psychosocial_codes(self):
        from .icd10 import behavioral_diagnoses
        codes = {item["code"] for item in behavioral_diagnoses()}
        self.assertIn("F41.1", codes)
        self.assertIn("Z63.0", codes)
        self.assertGreater(len(codes), 900)

    def test_client_codes_are_generated_and_unique(self):
        second = Client.objects.create(preferred_name="Casey")
        self.assertRegex(self.person.client_code, r"^SS-[A-F0-9]{8}$")
        self.assertNotEqual(self.person.client_code, second.client_code)

    def test_client_form_does_not_accept_chart_id(self):
        from .forms import ClientForm
        self.assertNotIn("client_code", ClientForm().fields)
        self.assertEqual(ClientForm().fields["pronouns"].widget.__class__.__name__, "Select")
        self.assertEqual(ClientForm().fields["preferred_name"].widget.__class__.__name__, "TextInput")

    def test_client_form_combines_first_and_last_name(self):
        from .forms import ClientForm
        form = ClientForm(data={
            "first_name": "Jordan", "last_name": "Taylor", "preferred_name": "Jordy",
            "date_of_birth": "", "pronouns": "they/them",
            "diagnosis_lookup": "F41.1 — Generalized anxiety disorder", "active": "on",
        })
        self.assertTrue(form.is_valid(), form.errors)
        person = form.save()
        self.assertEqual(person.record_name, "Jordan Taylor")
        self.assertEqual(person.preferred_name, "Jordy")

    def test_new_client_page_hides_active_checkbox_but_submits_active(self):
        response = self.client.get(reverse("client_new"))
        self.assertNotContains(response, "Currently active client")
        self.assertContains(response, 'name="active" value="on"', html=False)

    def test_edit_client_page_explains_archiving(self):
        response = self.client.get(reverse("client_edit", args=[self.person.pk]))
        self.assertContains(response, "Currently active client")
        self.assertContains(response, "archive the client")

    def test_client_selector_shows_name_then_chart_id(self):
        self.assertEqual(str(self.person), f"Jordan Taylor (Jordan) — {self.person.client_code}")

    def test_empty_client_can_be_deleted_with_confirmation(self):
        empty_client = Client.objects.create(record_name="Delete Me")
        response = self.client.post(reverse("client_delete", args=[empty_client.pk]), {"confirmation": "DELETE"})
        self.assertRedirects(response, reverse("client_list"))
        self.assertFalse(Client.objects.filter(pk=empty_client.pk).exists())

    def test_client_with_note_cannot_be_deleted(self):
        self.make_note()
        self.client.post(reverse("client_delete", args=[self.person.pk]), {"confirmation": "DELETE"})
        self.assertTrue(Client.objects.filter(pk=self.person.pk).exists())

    def test_deletion_requires_print_confirmation_and_exact_word(self):
        note = self.make_note()
        response = self.client.post(reverse("print_confirmed", args=[note.pk]))
        self.assertEqual(response.status_code, 200)
        token = self.client.session[f"delete_note_{note.pk}"]
        self.client.post(reverse("note_delete", args=[note.pk]), {"token": token, "confirmation": "delete"})
        self.assertTrue(ProgressNote.objects.filter(pk=note.pk).exists())
        self.client.post(reverse("note_delete", args=[note.pk]), {"token": token, "confirmation": "DELETE"})
        self.assertFalse(ProgressNote.objects.filter(pk=note.pk).exists())

    def test_snippet_page_groups_sections_in_soap_order(self):
        for section in "AOPS":
            Snippet.objects.create(section=section, label=f"{section} example", content="Example")
        response = self.client.get(reverse("snippet_list"))
        content = response.content.decode()
        positions = [content.index(f">{name}<") for name in ("Subjective", "Objective", "Assessment", "Plan")]
        self.assertEqual(positions, sorted(positions))

    def test_admin_page_saves_practice_profile(self):
        response = self.client.post(reverse("admin_settings"), {
            "action": "profile", "profile-palette": "dreamland", "profile-practice_name": "Example Counseling",
            "profile-address": "100 Main St\nWarner Robins, GA 31088", "profile-phone": "478-555-0100",
            "profile-email": "office@example.com", "profile-fax": "", "profile-clinician_name": "Jordan Clinician",
            "profile-credentials": "LPC", "profile-license_number": "LPC012345", "profile-npi": "1234567890",
        })
        self.assertRedirects(response, reverse("admin_settings"))
        profile = PracticeProfile.load()
        self.assertEqual(profile.practice_name, "Example Counseling")
        self.assertEqual(profile.clinician_name, "Jordan Clinician")
        self.assertEqual(profile.palette, "dreamland")
        self.assertContains(self.client.get(reverse("dashboard")), 'data-palette="dreamland"')

    def test_admin_page_changes_password_and_keeps_session(self):
        response = self.client.post(reverse("admin_settings"), {
            "action": "password", "password-old_password": "a-secure-test-password",
            "password-new_password1": "a-different-secure-test-password",
            "password-new_password2": "a-different-secure-test-password",
        })
        self.assertRedirects(response, reverse("admin_settings"))
        self.user.refresh_from_db()
        self.assertTrue(self.user.check_password("a-different-secure-test-password"))
        self.assertEqual(self.client.get(reverse("admin_settings")).status_code, 200)
