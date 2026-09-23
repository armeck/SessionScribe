from django.conf import settings
from .models import PracticeProfile

def provider_identity(request):
    if not request.user.is_authenticated:
        return {"provider_name": settings.PROVIDER_NAME, "provider_credentials": settings.PROVIDER_CREDENTIALS, "practice_profile": None}
    profile = PracticeProfile.load()
    return {
        "provider_name": profile.clinician_name or settings.PROVIDER_NAME,
        "provider_credentials": profile.credentials or settings.PROVIDER_CREDENTIALS,
        "practice_profile": profile,
    }
