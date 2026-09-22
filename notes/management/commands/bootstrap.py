import os
from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand
from notes.models import Snippet

DEFAULT_SNIPPETS = [
    ("S", "Reports improvement", "Client reports improvement in symptoms since the previous session."),
    ("S", "Reports ongoing symptoms", "Client reports continued symptoms affecting daily functioning."),
    ("O", "Alert and oriented", "Client was alert and oriented to person, place, time, and situation."),
    ("O", "Engaged", "Client was attentive, cooperative, and actively engaged throughout the session."),
    ("A", "Progressing", "Client is making progress toward established treatment goals."),
    ("A", "Limited progress", "Client demonstrates limited progress toward established treatment goals at this time."),
    ("P", "Continue plan", "Continue treatment according to the current treatment plan."),
    ("P", "Practice skills", "Client will practice the skills discussed before the next scheduled session."),
]

class Command(BaseCommand):
    help = "Create the single user and starter snippets"

    def handle(self, *args, **options):
        User = get_user_model()
        username = os.environ.get("SESSION_SCRIBE_USERNAME", "clinician")
        password = os.environ.get("SESSION_SCRIBE_PASSWORD")
        if not password:
            raise RuntimeError("SESSION_SCRIBE_PASSWORD is required")
        user, created = User.objects.get_or_create(username=username, defaults={"is_staff": True, "is_superuser": True})
        if created:
            user.set_password(password)
            user.save()
            self.stdout.write(self.style.SUCCESS(f"Created user {username}"))
        for order, (section, label, content) in enumerate(DEFAULT_SNIPPETS):
            Snippet.objects.get_or_create(section=section, label=label, defaults={"content": content, "sort_order": order})

