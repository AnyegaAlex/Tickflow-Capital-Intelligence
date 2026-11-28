"""Server-owned legal document configuration.

Draft documents must not be treated as effective legal terms or recorded as
user acceptance. Populate the version and SHA-256 values only after the
canonical publication documents have been approved and released.
"""

from dataclasses import dataclass
import re


@dataclass(frozen=True)
class LegalDocument:
    key: str
    version: str | None = None
    sha256: str | None = None
    source_path: str | None = None  # relative to repository root


# Intentionally unconfigured while the Terms and Privacy documents remain drafts.
TERMS = LegalDocument(key="terms")
PRIVACY_NOTICE = LegalDocument(key="privacy")


def legal_documents_configured() -> bool:
    """Return true only when both documents have explicit versions and SHA-256 pins."""
    documents = (TERMS, PRIVACY_NOTICE)
    return all(
        isinstance(document.version, str)
        and bool(document.version.strip())
        and isinstance(document.sha256, str)
        and re.fullmatch(r"[0-9a-fA-F]{64}", document.sha256) is not None
        for document in documents
    )
