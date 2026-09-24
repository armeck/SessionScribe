from datetime import date

from django.core.management.base import BaseCommand
from django.db import transaction

from notes.icd10 import behavioral_diagnoses
from notes.models import Client


# Entirely fictional fixtures. Stable, reserved chart IDs make reruns additive only.
SAMPLE_NAMES = [
    ("Avery", "Brook", "Ave"), ("Jordan", "Vale", "Jordy"),
    ("Morgan", "Reed", ""), ("Cameron", "Lake", "Cam"),
    ("Riley", "Meadow", ""), ("Taylor", "Wren", "Tay"),
    ("Casey", "Ash", ""), ("Alexandra", "Birch", "Alex"),
    ("Benjamin", "Cove", "Ben"), ("Samantha", "Glen", "Sam"),
    ("Elliot", "Pine", ""), ("Gabrielle", "Dale", "Gabby"),
    ("Nathaniel", "Fern", "Nate"), ("Quinn", "Harbor", ""),
    ("Josephine", "Rowan", "Jo"), ("Theodore", "Willow", "Theo"),
    ("Skyler", "Hill", "Sky"), ("Emerson", "Field", "Em"),
    ("Dakota", "Wood", ""), ("Jamie", "Stone", ""),
    ("Robin", "Marsh", ""), ("Parker", "Elm", ""),
    ("Finley", "Shore", "Finn"), ("Reese", "Bluff", ""),
    ("Charlie", "Hollow", ""),
]


class Command(BaseCommand):
    help = "Create 25 fictional SAMPLE clients. Existing records are never overwritten."

    @transaction.atomic
    def handle(self, *args, **options):
        descriptions = {item["code"]: item["description"] for item in behavioral_diagnoses()}
        codes = ["F41.1", "F32.0", "F43.23", "F43.21", "F40.10", "F43.10", "F90.0", "Z63.0", ""]
        pronouns = ["she/her", "he/him", "they/them", "use-name", "not-provided"]
        created = 0
        for index, (first, last, nickname) in enumerate(SAMPLE_NAMES):
            code = codes[index % len(codes)]
            _, added = Client.objects.get_or_create(
                client_code=f"DEMO-{index + 1:03d}",
                defaults={
                    "record_name": f"{first} {last} [SAMPLE]",
                    "preferred_name": nickname,
                    "date_of_birth": date(1955 + index * 2, index % 12 + 1, index % 27 + 1).isoformat(),
                    "pronouns": pronouns[index % len(pronouns)],
                    "diagnosis_code": code,
                    "diagnosis_description": descriptions[code] if code else "",
                    "active": True,
                },
            )
            created += int(added)
        self.stdout.write(self.style.SUCCESS(
            f"Created {created} fictional sample clients; skipped {len(SAMPLE_NAMES) - created} existing chart IDs. "
            "Sample chart IDs: DEMO-001 through DEMO-025. No notes created."
        ))
