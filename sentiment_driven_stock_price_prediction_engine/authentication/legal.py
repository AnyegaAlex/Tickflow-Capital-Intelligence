"""
Existing-user legal gate (GAP-03).

An authenticated user without an acceptance of the current Terms and an
acknowledgement of the current Privacy notice receives 403
`legal_acceptance_required` on normal endpoints. Exempt paths keep the
acceptance screen, logout, recovery, email verification and account
deletion working.
"""

import logging

from rest_framework import exceptions, status
from django.conf import settings
from django.core.checks import Error, register
from rest_framework_simplejwt.authentication import JWTAuthentication

from .legal_config import PRIVACY_NOTICE, TERMS, legal_documents_configured
from .models import PrivacyNoticeAcknowledgement, TermsAcceptance


logger = logging.getLogger(__name__)

LEGAL_ACCEPTANCE_CODE = "legal_acceptance_required"
ACCEPTANCE_ENDPOINT = "/api/v1/auth/legal/"
LEGAL_ACCEPTANCE_MESSAGE = (
    "You must accept the current Terms of Service and acknowledge the Privacy Policy to continue."
)


class LegalDocumentsNotConfigured(exceptions.APIException):
    """Legal acceptance cannot be collected until approved documents are pinned."""

    status_code = status.HTTP_503_SERVICE_UNAVAILABLE
    default_detail = "Legal documents are not approved for publication."
    default_code = "legal_documents_not_configured"

    def __init__(self):
        super().__init__(
            detail={
                "detail": self.default_detail,
                "code": self.default_code,
            },
            code=self.default_code,
        )


class LegalAcceptanceRequired(exceptions.PermissionDenied):
    """403 whose body carries a stable `code` so the frontend can show the acceptance screen."""

    status_code = status.HTTP_403_FORBIDDEN

    def __init__(self):
        super().__init__(
            detail={
                "detail": LEGAL_ACCEPTANCE_MESSAGE,
                "code": LEGAL_ACCEPTANCE_CODE,
                # Tells API and web clients exactly what to do next. Works with the same
                # API key or JWT the client already holds; no replacement key is needed.
                "acceptance": {
                    "endpoint": ACCEPTANCE_ENDPOINT,
                    "read": "GET the endpoint to see the current document versions and whether they are accepted.",
                    "submit": "POST the endpoint with accept_terms and acknowledge_privacy_notice both set to true.",
                    "method": "POST",
                    "body_example": '{"accept_terms": true, "acknowledge_privacy_notice": true}',
                },
            },
            code=LEGAL_ACCEPTANCE_CODE,
        )


# Exact route/method exemptions (relative to /api/v1/auth/). Do not use
# prefixes: a future nested route must not inherit an exemption accidentally.
EXEMPT_EXACT_METHODS = {
    "legal/": ("GET", "POST", "HEAD", "OPTIONS"),
    "verify-email/": ("GET", "POST"),
    "resend-verification/": ("POST",),
    "password-reset/": ("POST",),
    "password-reset/confirm/": ("POST",),
    "refresh/": ("POST",),
    "login/": ("POST",),
    "register/": ("POST",),
    "profile/": ("GET", "HEAD", "OPTIONS"),
    "delete-account/": ("GET", "HEAD", "OPTIONS"),
    "delete-account/cancel/": ("POST",),
}
AUTH_PREFIX = "/api/v1/auth/"


def is_exempt(request) -> bool:
    path = request.path or ""
    if not path.startswith(AUTH_PREFIX):
        return False
    rel = path[len(AUTH_PREFIX):]
    allowed_methods = EXEMPT_EXACT_METHODS.get(rel, ())
    return request.method in allowed_methods


def has_current_acceptance(user) -> bool:
    if not legal_documents_configured():
        return False
    terms_ok = TermsAcceptance.objects.filter(user=user, version=TERMS.version, content_hash=TERMS.sha256).exists()
    privacy_ok = PrivacyNoticeAcknowledgement.objects.filter(
        user=user, version=PRIVACY_NOTICE.version, content_hash=PRIVACY_NOTICE.sha256,
    ).exists()
    return terms_ok and privacy_ok


def enforce_legal_acceptance(user, request) -> None:
    """Enforce acceptance only after approved documents are explicitly enabled."""
    if not getattr(settings, "LEGAL_ACCEPTANCE_ENFORCEMENT_ENABLED", False):
        return
    if not legal_documents_configured():
        raise LegalDocumentsNotConfigured()
    if is_exempt(request):
        return
    if not has_current_acceptance(user):
        logger.info(f"Legal acceptance required: user_id={user.id} path={request.path}")
        raise LegalAcceptanceRequired()


class LegalGatedJWTAuthentication(JWTAuthentication):
    """JWT authentication that applies the legal gate after a successful token check."""

    def authenticate(self, request):
        result = super().authenticate(request)
        if result is None:
            return None
        user, _token = result
        enforce_legal_acceptance(user, request)
        return result


@register()
def check_legal_acceptance_configuration(app_configs, **kwargs):
    """Prevent enabling the legal gate without approved, versioned document pins."""
    if not getattr(settings, "LEGAL_ACCEPTANCE_ENFORCEMENT_ENABLED", False):
        return []
    if legal_documents_configured():
        return []
    return [Error(
        "Legal acceptance enforcement is enabled but approved Terms and Privacy document pins are missing.",
        hint="Complete legal review, publish the canonical documents, then set both document versions and SHA-256 hashes.",
        id="authentication.E001",
    )]
