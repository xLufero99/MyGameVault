"""Política centralizada para nombres de usuario reservados."""

import re
import unicodedata

RESERVED_USERNAME_PREFIXES = (
    "admin", "administrator", "support", "soporte", "moderator", "moderador",
    "system", "sistema", "root", "staff", "official", "oficial",
)


def normalize_username(value: str) -> str:
    normalized = unicodedata.normalize("NFKD", value).encode("ascii", "ignore").decode().casefold()
    return re.sub(r"[^a-z0-9]", "", normalized)


def is_reserved_username(value: str) -> bool:
    normalized = normalize_username(value)
    return bool(normalized) and any(normalized.startswith(prefix) for prefix in RESERVED_USERNAME_PREFIXES)


def validate_username_policy(value: str) -> str:
    value = value.strip()
    if is_reserved_username(value):
        raise ValueError("Ese username está reservado y no se puede utilizar")
    return value
