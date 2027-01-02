from app.services.login_approval_logic import confirm_page, result_page


def test_approval_page_uses_relaewerks_visual_language_and_keeps_explicit_post():
    page = confirm_page("/api/v1/auth/login/approve", "safe-token", "http://localhost:3000")

    assert "RelaeWerks" in page
    assert "color-scheme: light dark" in page
    assert "prefers-color-scheme: dark" in page
    assert "width=device-width" in page
    assert 'method="post"' in page
    assert 'name="token" value="safe-token"' in page
    assert "Return to RelaeWerks" in page


def test_approval_page_escapes_tokens_and_action_urls():
    page = confirm_page("/approve?x='bad", "<script>alert(1)</script>", "http://localhost:3000")

    assert "<script>" not in page
    assert "&lt;script&gt;" in page
    assert "x=&#x27;bad" in page


def test_result_page_matches_brand_and_escapes_messages():
    page = result_page(True, "Approved <script>nope</script>", "http://localhost:3000")

    assert "Login approved" in page
    assert "color-scheme: light dark" in page
    assert "Approved &lt;script&gt;nope&lt;/script&gt;" in page
    assert "http://localhost:3000/login" in page


def test_meeting_list_read_exposes_recording_availability():
    from app.schemas.meeting import MeetingListRead

    fields = MeetingListRead.model_fields
    assert "has_audio" in fields
    assert fields["has_audio"].default is False


def test_room_auto_processing_marks_enqueue_failure_as_failed():
    from pathlib import Path

    app_dir = Path(__file__).resolve().parents[1]  # the app package, on the host and in Docker (/app/app)
    source = (app_dir / "services" / "room_service.py").read_text(encoding="utf-8")
    assert "could not enqueue auto-processing for room meeting" in source
    assert "The room recording was saved, but the AI processing queue did not accept the job." in source
    assert "status=ProcessingStatus.FAILED" in source
