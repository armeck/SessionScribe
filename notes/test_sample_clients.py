from io import StringIO

from cryptography.fernet import Fernet
from django.core.management import call_command
from django.test import TestCase, override_settings

from notes.models import Client, ProgressNote


@override_settings(FIELD_ENCRYPTION_KEY=Fernet.generate_key().decode())
class SampleClientTests(TestCase):
    def test_seed_is_idempotent_and_preserves_existing_and_edited_clients(self):
        existing = Client.objects.create(record_name="Existing profile")
        call_command("seed_sample_clients", stdout=StringIO())
        samples = Client.objects.filter(client_code__startswith="DEMO-")
        self.assertEqual(samples.count(), 25)
        self.assertTrue(all("[SAMPLE]" in person.record_name and person.active for person in samples))
        self.assertTrue(samples.get(client_code="DEMO-001").diagnosis_description)
        sample = samples.get(client_code="DEMO-001")
        sample.preferred_name = "Edited nickname"
        sample.save()
        call_command("seed_sample_clients", stdout=StringIO())
        self.assertEqual(Client.objects.count(), 26)
        sample.refresh_from_db()
        existing.refresh_from_db()
        self.assertEqual(sample.preferred_name, "Edited nickname")
        self.assertEqual(existing.record_name, "Existing profile")
        self.assertEqual(ProgressNote.objects.count(), 0)
