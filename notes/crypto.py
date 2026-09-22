from cryptography.fernet import Fernet, InvalidToken
from django.conf import settings
from django.core.exceptions import ImproperlyConfigured

def _fernet():
    if not settings.FIELD_ENCRYPTION_KEY:
        raise ImproperlyConfigured("FIELD_ENCRYPTION_KEY is required")
    try:
        return Fernet(settings.FIELD_ENCRYPTION_KEY.encode())
    except (ValueError, TypeError) as exc:
        raise ImproperlyConfigured("FIELD_ENCRYPTION_KEY must be a valid Fernet key") from exc

def encrypt(value):
    if value in (None, ""):
        return ""
    return _fernet().encrypt(str(value).encode()).decode()

def decrypt(value):
    if value in (None, ""):
        return ""
    try:
        return _fernet().decrypt(value.encode()).decode()
    except InvalidToken:
        return "[Unable to decrypt]"

