from django.conf import settings

def provider_identity(request):
    return {"provider_name": settings.PROVIDER_NAME, "provider_credentials": settings.PROVIDER_CREDENTIALS}

