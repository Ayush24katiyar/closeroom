"""Outbox email delivery job and /jobs/run endpoint tests."""

from app.core.config import settings
from app.jobs import process_emails, run_jobs
from app.models.email import EmailOutbox
from app.repositories.email_outbox_repo import EmailOutboxRepository
from app.services.email_service import process_pending_emails


async def _add_outbox(
    session,
    *,
    to_email: str = "client@example.com",
    subject: str = "Hello",
    body: str = "Body text",
    kind: str = "test",
    attempts: int = 0,
) -> EmailOutbox:
    row = EmailOutbox(
        to_email=to_email,
        subject=subject,
        body=body,
        kind=kind,
        attempts=attempts,
    )
    session.add(row)
    await session.flush()
    return row


class _FakeSender:
    def __init__(self, *, fail: bool = False) -> None:
        self.fail = fail
        self.calls: list[dict[str, str]] = []

    async def __call__(self, *, to_email: str, subject: str, body: str) -> None:
        self.calls.append({"to_email": to_email, "subject": subject, "body": body})
        if self.fail:
            raise RuntimeError("provider exploded")


async def test_process_pending_emails_marks_sent_with_injected_sender(
    db_session, test_database
):
    row = await _add_outbox(
        db_session,
        to_email="dana@example.com",
        subject="Verify",
        body="Code 123456",
    )
    await db_session.commit()
    sender = _FakeSender()

    result = await process_pending_emails(db_session, sender=sender)
    await db_session.commit()

    assert result == {"sent": 1, "failed": 0}
    assert sender.calls == [
        {"to_email": "dana@example.com", "subject": "Verify", "body": "Code 123456"}
    ]
    async with test_database.sessionmaker() as fresh:
        stored = await fresh.get(EmailOutbox, row.id)
        assert stored is not None
        assert stored.sent_at is not None
        assert stored.attempts == 0
        assert stored.last_error is None
        assert stored.body == "[redacted after sending]"


async def test_process_pending_emails_records_failure_and_attempts(
    db_session, test_database
):
    row = await _add_outbox(db_session, attempts=1)
    await db_session.commit()
    sender = _FakeSender(fail=True)

    result = await process_pending_emails(db_session, sender=sender)
    await db_session.commit()

    assert result == {"sent": 0, "failed": 1}
    async with test_database.sessionmaker() as fresh:
        stored = await fresh.get(EmailOutbox, row.id)
        assert stored is not None
        assert stored.sent_at is None
        assert stored.attempts == 2
        assert stored.last_error == "provider exploded"
        assert stored.body == "Body text"


async def test_process_pending_emails_skips_rows_at_attempt_limit(
    db_session, test_database
):
    row = await _add_outbox(db_session, attempts=5)
    await db_session.commit()
    sender = _FakeSender()

    result = await process_pending_emails(db_session, sender=sender)
    await db_session.commit()

    assert result == {"sent": 0, "failed": 0}
    assert sender.calls == []
    async with test_database.sessionmaker() as fresh:
        stored = await fresh.get(EmailOutbox, row.id)
        assert stored is not None
        assert stored.attempts == 5
        assert stored.sent_at is None


async def test_process_emails_job_run_commits(db_session, test_database):
    row = await _add_outbox(db_session, to_email="job@example.com")
    await db_session.commit()
    sender = _FakeSender()

    result = await process_emails.run(
        session_factory=test_database.sessionmaker, sender=sender
    )

    assert result == {"sent": 1, "failed": 0}
    async with test_database.sessionmaker() as fresh:
        stored = await fresh.get(EmailOutbox, row.id)
        assert stored is not None
        assert stored.sent_at is not None
        assert stored.body == "[redacted after sending]"


async def test_list_pending_skips_rows_locked_by_another_drain(
    db_session, test_database
):
    row = await _add_outbox(db_session, to_email="lock@example.com")
    await db_session.commit()

    async with test_database.sessionmaker() as first:
        locked = await EmailOutboxRepository(first).list_pending()
        assert [item.id for item in locked] == [row.id]

        async with test_database.sessionmaker() as second:
            assert await EmailOutboxRepository(second).list_pending() == []

        await first.commit()

    async with test_database.sessionmaker() as third:
        visible = await EmailOutboxRepository(third).list_pending()
        assert [item.id for item in visible] == [row.id]


async def test_run_jobs_combined_cli_runs_both_processors(db_session, test_database):
    row = await _add_outbox(db_session, to_email="cli@example.com")
    await db_session.commit()
    sender = _FakeSender()

    result = await run_jobs.run(
        session_factory=test_database.sessionmaker, sender=sender
    )

    assert result == {
        "reminders": {"sent": 0, "cancelled": 0},
        "emails": {"sent": 1, "failed": 0},
    }
    async with test_database.sessionmaker() as fresh:
        stored = await fresh.get(EmailOutbox, row.id)
        assert stored is not None
        assert stored.sent_at is not None
        assert stored.body == "[redacted after sending]"


# ----------------------------------------------------------------------- /jobs/run


async def test_jobs_run_rejects_missing_or_wrong_token(api_client, monkeypatch):
    monkeypatch.setattr(settings, "jobs_token", "top-secret")

    missing = await api_client.post("/jobs/run")
    assert missing.status_code == 401
    assert missing.json() == {"detail": "Invalid jobs token.", "code": "unauthorized"}

    wrong = await api_client.post("/jobs/run", headers={"X-Jobs-Token": "nope"})
    assert wrong.status_code == 401
    assert wrong.json() == {"detail": "Invalid jobs token.", "code": "unauthorized"}


async def test_jobs_run_rejects_when_token_not_configured(api_client, monkeypatch):
    monkeypatch.setattr(settings, "jobs_token", "")

    response = await api_client.post("/jobs/run", headers={"X-Jobs-Token": "anything"})
    assert response.status_code == 401
    assert response.json()["code"] == "unauthorized"


async def test_jobs_run_with_token_processes_emails(
    api_client, db_session, test_database, monkeypatch
):
    monkeypatch.setattr(settings, "jobs_token", "top-secret")
    monkeypatch.setattr(settings, "brevo_api_key", "")
    row = await _add_outbox(db_session, to_email="api@example.com")
    await db_session.commit()

    response = await api_client.post(
        "/jobs/run", headers={"X-Jobs-Token": "top-secret"}
    )

    assert response.status_code == 200
    assert response.json() == {
        "reminders": {"sent": 0, "cancelled": 0},
        "emails": {"sent": 1, "failed": 0},
    }
    async with test_database.sessionmaker() as fresh:
        stored = await fresh.get(EmailOutbox, row.id)
        assert stored is not None
        assert stored.sent_at is not None
