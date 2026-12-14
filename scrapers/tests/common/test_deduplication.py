from datetime import datetime, timedelta, timezone

from common.models import JobListing
from common.deduplication import (
    normalize_url,
    generate_dedup_hash,
    prepare_dedup_data,
    same_url,
    same_or_close_posted_at,
)


def _job(**kwargs):
    defaults = {
        "title": "Software Engineer",
        "company": "Acme PLC",
        "location": "Addis Ababa",
        "url": "https://example.com/jobs/1",
        "description": "Build APIs with Laravel and PostgreSQL." * 5,
        "requirements": "PHP, Laravel",
        "responsibilities": "Write code",
        "source": "Test",
    }
    defaults.update(kwargs)
    return JobListing(**defaults)


def test_same_url_after_tracking_params():
    j1 = _job(url="https://example.com/job/1?utm_source=tg")
    j2 = _job(url="https://example.com/job/1")
    assert same_url(j1, j2) is True


def test_different_urls_not_same():
    j1 = _job(url="https://example.com/job/1")
    j2 = _job(url="https://example.com/job/2")
    assert same_url(j1, j2) is False


def test_identical_jobs_same_hash():
    j1 = _job()
    j2 = _job()
    assert generate_dedup_hash(j1) == generate_dedup_hash(j2)


def test_different_titles_different_hash():
    j1 = _job(title="Backend Engineer")
    j2 = _job(title="Frontend Engineer")
    assert generate_dedup_hash(j1) != generate_dedup_hash(j2)


def test_prepare_dedup_data_has_hash():
    data = prepare_dedup_data(_job())
    assert data.dedup_hash
    assert len(data.dedup_hash) == 64  # sha256 hex
    assert data.title
    assert data.company


def test_same_or_close_posted_at_handles_mixed_timezones():
    aware = datetime(
        2026, 12, 14, 12,
        tzinfo=timezone(timedelta(hours=3)),
    )
    naive = datetime(2026, 12, 14, 9)

    assert same_or_close_posted_at(
        {"posted_at": aware},
        {"posted_at": naive},
    ) is True


def test_same_or_close_posted_at_compares_elapsed_days():
    first = datetime(2026, 12, 1, tzinfo=timezone.utc)
    within_limit = datetime(2026, 12, 6, tzinfo=timezone.utc)
    outside_limit = datetime(2026, 12, 6, 0, 1, tzinfo=timezone.utc)

    assert same_or_close_posted_at(
        {"posted_at": first},
        {"posted_at": within_limit},
    ) is True
    assert same_or_close_posted_at(
        {"posted_at": first},
        {"posted_at": outside_limit},
    ) is False


from common.deduplication import (
    normalize_text,
    normalize_title as dedup_normalize_title,
    text_similarity,
)


def test_normalize_text_basic():
    assert normalize_text("Software-Engineer!!!") == "software engineer"
    assert normalize_text(None) == ""


def test_dedup_title_strips_generic_words():
    result = dedup_normalize_title("Software Engineer Vacancy Position")
    assert "vacancy" not in result
    assert "position" not in result
    assert "software" in result
    assert "engineer" in result


def test_text_similarity_identical():
    assert text_similarity("hello world", "hello world") == 1.0
    assert text_similarity("", "hello") == 0.0


def test_same_company_different_source_same_hash():
    j1 = _job(source="EthioJobs", url="https://a.com/1")
    j2 = _job(source="GeezJobs", url="https://b.com/2")
    # hash ignores source and URL
    assert generate_dedup_hash(j1) == generate_dedup_hash(j2)