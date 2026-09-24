from datetime import date, time
from cryptography.fernet import Fernet
from django.contrib.auth import get_user_model
from django.test import TestCase, override_settings
from django.urls import reverse
from .display_names import client_names
from .models import Client, ProgressNote


@override_settings(FIELD_ENCRYPTION_KEY=Fernet.generate_key().decode())
class DashboardTests(TestCase):
    def test_name_formats_and_sample_marker(self):
        for name in ("Arya Stark", "Stark, Arya"):
            self.assertEqual(client_names(Client(record_name=name))[:2], ("Stark, Arya", "Arya, Stark"))
        self.assertEqual(client_names(Client(record_name="Avery Brook [SAMPLE]"))[0], "Brook, Avery [SAMPLE]")
        self.assertEqual(client_names(Client(record_name="Morgan"))[0], "Morgan")

    def test_dropdown_sorting_all_drafts_and_navigation(self):
        self.client.force_login(get_user_model().objects.create_user("tester"))
        amy = Client.objects.create(record_name="Amy Zebra")
        zoe = Client.objects.create(record_name="Zoe Alpha")
        Client.objects.create(record_name="Inactive Client", active=False)
        notes = []
        for index in range(12):
            notes.append(ProgressNote.objects.create(client=amy if index % 2 else zoe,
                service_date=date(2026, 9, index + 1), start_time=time(9), end_time=time(10),
                modality="in_person", service_type="individual", diagnosis_code="F41.1"))
        response = self.client.get(reverse("dashboard"))
        self.assertEqual([c.pk for c in response.context["clients"]], [zoe.pk, amy.pk])
        self.assertEqual(len(response.context["drafts"]), 12)
        self.assertEqual(response.context["drafts"][0].client_id, amy.pk)
        self.assertContains(response, "Alpha, Zoe")
        self.assertContains(response, "Amy, Zebra")
        self.assertNotContains(response, "Inactive Client")
        self.assertRedirects(self.client.get(reverse("dashboard"), {"draft": notes[0].pk}), reverse("note_preview", args=[notes[0].pk]))
        notes[0].status = "printed"
        notes[0].save()
        self.assertEqual(self.client.get(reverse("dashboard"), {"draft": notes[0].pk}).status_code, 404)
        self.assertEqual(self.client.get(reverse("dashboard"), {"draft": "bad"}).status_code, 404)
