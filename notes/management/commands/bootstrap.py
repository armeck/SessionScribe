import os
from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand
from notes.models import Snippet

DEFAULT_SNIPPETS = [
    # Subjective: the client's report and lived experience.
    ("S", "Reports improvement", "Client reports improvement in symptoms since the previous session."),
    ("S", "Reports ongoing symptoms", "Client reports continued symptoms affecting daily functioning."),
    ("S", "Symptoms unchanged", "Client reports symptoms have remained generally unchanged since the previous session."),
    ("S", "Increased stress", "Client reports increased stress associated with recent situational demands."),
    ("S", "Reduced distress", "Client reports reduced emotional distress and improved ability to manage current stressors."),
    ("S", "Sleep difficulty", "Client reports difficulty with sleep that is contributing to daytime distress or impairment."),
    ("S", "Relationship concerns", "Client discussed interpersonal concerns and their effect on mood and functioning."),
    ("S", "Coping skills helpful", "Client reports using previously discussed coping strategies with perceived benefit."),
    ("S", "Coping skills difficult", "Client reports difficulty consistently applying previously discussed coping strategies."),
    ("S", "Motivated for change", "Client expresses motivation to continue working toward established treatment goals."),
    ("S", "Ambivalence", "Client expresses ambivalence regarding change and explored factors contributing to that ambivalence."),
    ("S", "Functional impact", "Client reports symptoms are affecting functioning in important areas of daily life."),

    # Objective: observable presentation and interventions used.
    ("O", "Alert and oriented", "Client was alert and oriented to person, place, time, and situation."),
    ("O", "Engaged", "Client was attentive, cooperative, and actively engaged throughout the session."),
    ("O", "Mood congruent", "Observed affect was congruent with the mood and content described during the session."),
    ("O", "Appropriate appearance", "Client's appearance and behavior were appropriate to the setting."),
    ("O", "Clear speech", "Speech was clear, coherent, and within expected limits for rate and volume."),
    ("O", "Logical thought process", "Thought process appeared logical, organized, and goal directed."),
    ("O", "Reflective listening", "Therapist used reflective listening, validation, and open-ended questions to support exploration."),
    ("O", "CBT intervention", "Therapist used cognitive-behavioral interventions to identify and examine patterns in thoughts, emotions, and behavior."),
    ("O", "Psychoeducation", "Therapist provided psychoeducation relevant to the client's presenting concerns and treatment goals."),
    ("O", "Grounding practice", "Therapist guided the client in practicing grounding and present-focused regulation skills."),
    ("O", "Problem solving", "Therapist facilitated structured problem solving and exploration of available choices."),
    ("O", "Strengths based", "Therapist used a strengths-based approach to identify existing resources and effective coping responses."),
    ("O", "Motivational interviewing", "Therapist used motivational interviewing strategies to explore readiness, values, and barriers to change."),
    ("O", "Treatment goals reviewed", "Therapist and client reviewed current treatment goals and their relevance to present concerns."),

    # Assessment: clinical synthesis, response, progress, and necessity.
    ("A", "Progressing", "Client is making progress toward established treatment goals."),
    ("A", "Limited progress", "Client demonstrates limited progress toward established treatment goals at this time."),
    ("A", "Maintaining gains", "Client appears to be maintaining previously achieved gains and applying skills with increasing consistency."),
    ("A", "Symptoms improving", "Current presentation and client report indicate improvement in targeted symptoms."),
    ("A", "Symptoms persist", "Targeted symptoms remain present and continue to support the need for ongoing treatment."),
    ("A", "Symptoms intensified", "Client reports increased symptom intensity with associated impact on current functioning."),
    ("A", "Insight increased", "Client demonstrated increased insight into patterns contributing to current concerns."),
    ("A", "Skill acquisition", "Client demonstrated developing ability to understand and apply the skills addressed in treatment."),
    ("A", "Responded positively", "Client responded positively to the interventions used and participated in identifying next steps."),
    ("A", "Ongoing medical necessity", "Ongoing treatment remains clinically indicated due to continued symptoms and functional impact."),
    ("A", "Goal remains appropriate", "The current treatment goal remains appropriate based on the client's presentation and reported needs."),
    ("A", "Goal requires revision", "Current presentation suggests that the treatment goal or intervention approach may require revision."),

    # Plan: next steps and continuity of care.
    ("P", "Continue plan", "Continue treatment according to the current treatment plan."),
    ("P", "Practice skills", "Client will practice the skills discussed before the next scheduled session."),
    ("P", "Continue weekly", "Continue individual psychotherapy on a weekly basis."),
    ("P", "Continue biweekly", "Continue individual psychotherapy on a biweekly basis."),
    ("P", "Review progress", "Review progress toward treatment goals during the next scheduled session."),
    ("P", "Monitor symptoms", "Continue to monitor symptom frequency, intensity, and effect on functioning."),
    ("P", "Track triggers", "Client will observe and record relevant triggers, responses, and coping efforts before the next session."),
    ("P", "Use grounding", "Client will practice selected grounding or regulation strategies between sessions."),
    ("P", "Behavioral activation", "Client will complete the agreed-upon behavioral activation step before the next session."),
    ("P", "Communication practice", "Client will practice the communication strategy developed during the session."),
    ("P", "Update treatment plan", "Therapist and client will review and update the treatment plan at the next appropriate interval."),
    ("P", "Coordinate care", "Coordinate with other authorized providers as clinically appropriate and consistent with client consent."),
    ("P", "Follow up as scheduled", "Client will return for the next appointment as scheduled."),
    ("P", "Earlier follow-up", "Client was encouraged to contact the practice regarding an earlier appointment if clinically needed."),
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
