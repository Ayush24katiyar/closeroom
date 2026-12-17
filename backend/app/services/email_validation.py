"""Deliverability checks for account email addresses before creating an account."""

import logging
from difflib import SequenceMatcher

import dns.asyncresolver
import dns.exception
import dns.resolver
from disposable_email_domains import blocklist as _raw_disposable_blocklist

from app.core.config import settings
from app.core.errors import AppError
from app.core.security import normalize_email

logger = logging.getLogger(__name__)

POPULAR_DOMAINS: tuple[str, ...] = (
    "gmail.com",
    "googlemail.com",
    "yahoo.com",
    "yahoo.co.uk",
    "yahoo.co.in",
    "outlook.com",
    "hotmail.com",
    "hotmail.co.uk",
    "live.com",
    "msn.com",
    "icloud.com",
    "me.com",
    "aol.com",
    "proton.me",
    "protonmail.com",
    "zoho.com",
    "gmx.com",
    "mail.com",
    "yandex.com",
    "fastmail.com",
)

_POPULAR_DOMAIN_SET = frozenset(POPULAR_DOMAINS)
_DISPOSABLE_DOMAINS = frozenset(domain.lower() for domain in _raw_disposable_blocklist)


def is_disposable_domain(domain: str) -> bool:
    normalized = domain.strip().lower().rstrip(".")
    if not normalized:
        return False
    labels = normalized.split(".")
    return any(".".join(labels[i:]) in _DISPOSABLE_DOMAINS for i in range(len(labels)))


def suggest_domain(domain: str) -> str | None:
    normalized = domain.strip().lower().rstrip(".")
    if not normalized or normalized in _POPULAR_DOMAIN_SET:
        return None

    best: str | None = None
    best_ratio = 0.0
    for candidate in POPULAR_DOMAINS:
        ratio = SequenceMatcher(None, normalized, candidate).ratio()
        if ratio > best_ratio:
            best, best_ratio = candidate, ratio
    if best is not None and best != normalized and best_ratio >= 0.9:
        return best

    # TLD-only slips (e.g. gmail.con) score below the full-string threshold.
    base, _, tld = normalized.partition(".")
    if base and tld and "." not in tld:
        for candidate in POPULAR_DOMAINS:
            candidate_base, _, candidate_tld = candidate.partition(".")
            if (
                candidate_base == base
                and tld != candidate_tld
                and SequenceMatcher(None, tld, candidate_tld).ratio() >= 0.6
            ):
                return candidate
    return None


async def _domain_accepts_mail(domain: str) -> bool | None:
    """Return True/False for a definitive DNS verdict, None when DNS is unavailable."""
    resolver = dns.asyncresolver.Resolver()
    resolver.lifetime = 3.0
    resolver.timeout = 2.0
    try:
        mx_records = await resolver.resolve(domain, "MX")
    except dns.resolver.NXDOMAIN:
        return False
    except dns.resolver.NoAnswer:
        mx_records = None
    except (dns.exception.Timeout, dns.resolver.NoNameservers) as exc:
        logger.warning("DNS MX lookup for %s was inconclusive: %s", domain, exc)
        return None
    except dns.exception.DNSException as exc:
        logger.warning("DNS MX lookup for %s failed: %s", domain, exc)
        return None

    if mx_records is not None:
        exchanges = [str(record.exchange) for record in mx_records]
        if any(exchange == "." for exchange in exchanges):
            return False
        if exchanges:
            return True

    # RFC 5321 fallback: no MX records, check whether the domain resolves at all.
    for record_type in ("A", "AAAA"):
        try:
            answers = await resolver.resolve(domain, record_type)
        except dns.resolver.NXDOMAIN:
            return False
        except dns.resolver.NoAnswer:
            continue
        except (dns.exception.Timeout, dns.resolver.NoNameservers) as exc:
            logger.warning("DNS %s lookup for %s was inconclusive: %s", record_type, domain, exc)
            return None
        except dns.exception.DNSException as exc:
            logger.warning("DNS %s lookup for %s failed: %s", record_type, domain, exc)
            return None
        if answers:
            return True
    return False


async def validate_deliverable_email(email: str) -> None:
    normalized = normalize_email(email)
    domain = normalized.rpartition("@")[2]

    if is_disposable_domain(domain):
        raise AppError(
            "Disposable email addresses aren't supported. Use a permanent inbox.",
            status_code=422,
            code="invalid_email",
        )

    suggestion = suggest_domain(domain)
    if settings.email_dns_validation:
        accepts_mail = await _domain_accepts_mail(domain)
        if accepts_mail is False:
            if suggestion is not None:
                raise AppError(
                    f"That email domain looks misspelled. Did you mean @{suggestion}?",
                    status_code=422,
                    code="invalid_email",
                    details={"suggested_domain": suggestion},
                )
            raise AppError(
                "That email domain can't receive mail. Check the address for typos and try again.",
                status_code=422,
                code="invalid_email",
            )
        # A definitive "accepts mail" or an inconclusive DNS lookup wins over a
        # textual typo suggestion: real domains like gmail.co/mail.co exist.
        return

    if suggestion is not None:
        raise AppError(
            f"That email domain looks misspelled. Did you mean @{suggestion}?",
            status_code=422,
            code="invalid_email",
            details={"suggested_domain": suggestion},
        )
