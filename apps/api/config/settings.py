from pathlib import Path

import os
from django.core.management.utils import get_random_secret_key
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
ROOT_DIR = BASE_DIR.parents[1]
load_dotenv(ROOT_DIR / ".env")
load_dotenv(BASE_DIR / ".env")

SECRET_KEY = os.getenv("DJANGO_SECRET_KEY") or get_random_secret_key()
DEBUG = os.getenv("DJANGO_DEBUG", "1") == "1"
ALLOWED_HOSTS = [
    host.strip()
    for host in os.getenv("DJANGO_ALLOWED_HOSTS", "localhost,127.0.0.1").split(",")
    if host.strip()
]
DEFAULT_WEB_ORIGINS = (
    "http://localhost:5173,http://127.0.0.1:5173,"
    "http://localhost:5174,http://127.0.0.1:5174"
)
CORS_ALLOWED_ORIGINS = [
    origin.strip()
    for origin in os.getenv(
        "DJANGO_CORS_ALLOWED_ORIGINS", DEFAULT_WEB_ORIGINS
    ).split(",")
    if origin.strip()
]
CORS_ALLOW_CREDENTIALS = True
CSRF_TRUSTED_ORIGINS = [
    origin.strip()
    for origin in os.getenv(
        "DJANGO_CSRF_TRUSTED_ORIGINS", DEFAULT_WEB_ORIGINS
    ).split(",")
    if origin.strip()
]
ENABLE_AMHARIC = os.getenv("ENABLE_AMHARIC", "0") == "1"
AI_PROVIDER = os.getenv("AI_PROVIDER", "mock").strip().lower()
HASAB_API_KEY = os.getenv("HASAB_API_KEY", "").strip()
HASAB_API_BASE_URL = os.getenv(
    "HASAB_API_BASE_URL", "https://api.hasab.ai/api"
).rstrip("/")
HASAB_CHAT_MODEL = os.getenv("HASAB_CHAT_MODEL", "hasab-1-main").strip()
HASAB_TIMEOUT_SECONDS = float(os.getenv("HASAB_TIMEOUT_SECONDS", "15"))
HASAB_MAX_RETRIES = int(os.getenv("HASAB_MAX_RETRIES", "2"))
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "").strip()
GEMINI_API_BASE_URL = os.getenv(
    "GEMINI_API_BASE_URL", "https://generativelanguage.googleapis.com/v1beta"
).rstrip("/")
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-3.6-flash").strip()
GEMINI_TIMEOUT_SECONDS = float(os.getenv("GEMINI_TIMEOUT_SECONDS", "45"))
GEMINI_MAX_RETRIES = int(os.getenv("GEMINI_MAX_RETRIES", "2"))
AI_MAX_AUDIO_BYTES = int(
    os.getenv(
        "AI_MAX_AUDIO_BYTES",
        os.getenv("HASAB_MAX_AUDIO_BYTES", str(10 * 1024 * 1024)),
    )
)
PHONE_HMAC_SECRET = os.getenv("PHONE_HMAC_SECRET", "dev-phone-secret-change-me")
USSD_SERVICE_CODE = os.getenv("USSD_SERVICE_CODE", "*712#")
COMPLAINT_SLA_HOURS = {
    "emergency": int(os.getenv("COMPLAINT_SLA_EMERGENCY_HOURS", "4")),
    "serious": int(os.getenv("COMPLAINT_SLA_SERIOUS_HOURS", "24")),
    "normal": int(os.getenv("COMPLAINT_SLA_NORMAL_HOURS", "72")),
}

INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "corsheaders",
    "rest_framework",
    "hear_me.resources.apps.ResourcesConfig",
    "hear_me.complaints.apps.ComplaintsConfig",
    "hear_me.staff.apps.StaffConfig",
]

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "corsheaders.middleware.CorsMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "config.urls"
TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

WSGI_APPLICATION = "config.wsgi.application"
ASGI_APPLICATION = "config.asgi.application"

DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.sqlite3",
        "NAME": BASE_DIR / "db.sqlite3",
    }
}

AUTH_PASSWORD_VALIDATORS = []

LANGUAGE_CODE = "en"
TIME_ZONE = "UTC"
USE_I18N = True
USE_TZ = True

STATIC_URL = "static/"
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

REST_FRAMEWORK = {
    "DEFAULT_RENDERER_CLASSES": [
        "rest_framework.renderers.JSONRenderer",
    ],
    "DEFAULT_THROTTLE_RATES": {
        "complaint_create": os.getenv("COMPLAINT_CREATE_THROTTLE", "60/hour"),
        "complaint_lookup": os.getenv("COMPLAINT_LOOKUP_THROTTLE", "30/min"),
        "auth_login": os.getenv("AUTH_LOGIN_THROTTLE", "10/min"),
        "staff_application": os.getenv("STAFF_APPLICATION_THROTTLE", "5/hour"),
        "staff_application_status": os.getenv("STAFF_APPLICATION_STATUS_THROTTLE", "30/hour"),
        "ai_analyze": os.getenv("AI_ANALYZE_THROTTLE", "30/min"),
        "ai_transcribe": os.getenv("AI_TRANSCRIBE_THROTTLE", "20/min"),
        "ai_translate": os.getenv("AI_TRANSLATE_THROTTLE", "30/min"),
    },
}

LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "handlers": {
        "console": {
            "class": "logging.StreamHandler",
        },
    },
    "root": {
        "handlers": ["console"],
        "level": "WARNING",
    },
}
