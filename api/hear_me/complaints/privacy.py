import hashlib
import hmac
import secrets

from django.conf import settings
from django.contrib.auth.hashers import check_password, make_password


def normalize_phone(raw):
    value = "".join(ch for ch in str(raw or "") if ch.isdigit() or ch == "+")
    if value.startswith("+"):
        value = value[1:]
    if value.startswith("251"):
        return f"+{value}"
    if value.startswith("0"):
        return f"+251{value[1:]}"
    if value.startswith("9") and len(value) == 9:
        return f"+251{value}"
    return f"+{value}"


def phone_hmac(raw):
    secret = settings.PHONE_HMAC_SECRET.encode("utf-8")
    normalized = normalize_phone(raw).encode("utf-8")
    return hmac.new(secret, normalized, hashlib.sha256).hexdigest()


def generate_case_code():
    # USSD handsets can only send digits, so keep the case code numeric.
    return str(secrets.randbelow(90_000_000) + 10_000_000)


def generate_pin():
    return str(secrets.randbelow(9_000) + 1_000)


def hash_pin(pin):
    return make_password(pin)


def verify_pin(pin, hashed):
    if not pin or not hashed:
        return False
    return check_password(pin, hashed)
