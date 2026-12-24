def test_create_and_list_candidates(client, make_job):
    job = make_job()
    first = client.post(
        f"/api/jobs/{job['id']}/candidates",
        json={"display_name": "Candidat Un"},
    )
    assert first.status_code == 201
    assert first.json()["candidate_reference"] == "CAND-001"
    assert first.json()["job_id"] == job["id"]

    second = client.post(f"/api/jobs/{job['id']}/candidates", json={})
    assert second.status_code == 201
    assert second.json()["candidate_reference"] == "CAND-002"

    listed = client.get(f"/api/jobs/{job['id']}/candidates")
    assert listed.status_code == 200
    assert listed.json() == []

    all_candidates = client.get("/api/candidates")
    assert all_candidates.status_code == 200
    assert all_candidates.json() == []


def test_candidate_isolation_between_jobs(client, make_job):
    job_a = make_job(title="Offre A")
    job_b = make_job(title="Offre B")
    client.post(f"/api/jobs/{job_a['id']}/candidates", json={"display_name": "A"})
    candidate_b = client.post(
        f"/api/jobs/{job_b['id']}/candidates", json={"display_name": "B"}
    ).json()

    assert client.get(f"/api/jobs/{job_a['id']}/candidates").json() == []
    assert client.get(f"/api/jobs/{job_b['id']}/candidates").json() == []

    mismatch = client.post(
        "/api/assistant/chat",
        json={
            "job_id": job_a["id"],
            "candidate_id": candidate_b["id"],
            "question": "Quelles compétences Python sont mentionnées ?",
        },
    )
    assert mismatch.status_code == 403
    assert mismatch.json()["detail"]["code"] == "ACCES_REFUSE"


def test_candidate_detail_and_delete(client, make_job):
    job = make_job()
    candidate = client.post(
        f"/api/jobs/{job['id']}/candidates", json={"display_name": "Profil test"}
    ).json()

    detail = client.get(f"/api/candidates/{candidate['id']}")
    assert detail.status_code == 200
    payload = detail.json()
    assert payload["candidate_reference"] == "CAND-001"
    assert payload["job_title"] == job["title"]
    assert payload["job_organization"] == job["organization"]
    assert payload["documents"] == []
    assert payload["processing_status"] == "aucun_document"

    deleted = client.delete(f"/api/candidates/{candidate['id']}")
    assert deleted.status_code == 204
    assert client.get(f"/api/candidates/{candidate['id']}").status_code == 404


def test_candidate_creation_requires_existing_job(client):
    response = client.post(
        "/api/jobs/offre-inconnue/candidates", json={"display_name": "Test"}
    )
    assert response.status_code == 404
    assert response.json()["detail"]["code"] == "OFFRE_INTROUVABLE"


def test_candidate_without_documents_cannot_use_assistant(client, make_job):
    job = make_job()
    candidate = client.post(f"/api/jobs/{job['id']}/candidates", json={}).json()
    response = client.post(
        "/api/assistant/chat",
        json={
            "job_id": job["id"],
            "candidate_id": candidate["id"],
            "question": "Quelles compétences Python sont mentionnées ?",
        },
    )
    assert response.status_code == 409
    assert response.json()["detail"]["code"] == "AUCUN_DOCUMENT_TRAITE"


def test_candidate_without_documents_cannot_be_analyzed(client, make_job):
    job = make_job()
    candidate = client.post(f"/api/jobs/{job['id']}/candidates", json={}).json()
    response = client.post(f"/api/candidates/{candidate['id']}/analyze")
    assert response.status_code == 409
    assert response.json()["detail"]["code"] == "AUCUN_DOCUMENT"


def test_candidate_payload_has_no_score_or_ranking(client, make_candidate):
    candidate = make_candidate()
    forbidden = {"score", "rank", "ranking", "recommendation", "suitability", "decision"}
    assert forbidden.isdisjoint(candidate.keys())
    detail = client.get(f"/api/candidates/{candidate['id']}").json()
    assert forbidden.isdisjoint(detail.keys())


def test_deleting_job_removes_candidates(client, make_job):
    job = make_job()
    candidate = client.post(f"/api/jobs/{job['id']}/candidates", json={}).json()
    assert client.delete(f"/api/jobs/{job['id']}").status_code == 204
    assert client.get(f"/api/candidates/{candidate['id']}").status_code == 404


def test_candidate_references_are_not_reused_after_deletion(client, make_job):
    job = make_job()
    first = client.post(f"/api/jobs/{job['id']}/candidates", json={}).json()
    second = client.post(f"/api/jobs/{job['id']}/candidates", json={}).json()
    assert first["candidate_reference"] == "CAND-001"
    assert second["candidate_reference"] == "CAND-002"

    assert client.delete(f"/api/candidates/{first['id']}").status_code == 204

    third = client.post(f"/api/jobs/{job['id']}/candidates", json={})
    assert third.status_code == 201, third.text
    assert third.json()["candidate_reference"] == "CAND-003"


def test_candidate_can_apply_once_and_only_sees_own_applications(
    client, make_job, as_candidate
):
    from app.core.auth import get_current_user
    from tests.conftest import TEST_RECRUITER

    client.app.dependency_overrides[get_current_user] = lambda: TEST_RECRUITER
    job = make_job()
    client.app.dependency_overrides[get_current_user] = lambda: as_candidate

    opened = client.get("/api/candidate/jobs")
    assert opened.status_code == 200
    assert any(item["id"] == job["id"] for item in opened.json())

    created = client.post(
        f"/api/jobs/{job['id']}/candidates",
        json={"display_name": "Compte candidat"},
    )
    assert created.status_code == 201
    assert created.json()["application_status"] == "pending"

    applications = client.get("/api/candidate/applications")
    assert applications.status_code == 200
    assert applications.json() == []

    duplicate = client.post(f"/api/jobs/{job['id']}/candidates", json={})
    assert duplicate.status_code == 409
    assert duplicate.json()["detail"]["code"] == "CANDIDATURE_EXISTANTE"


def test_candidate_can_permanently_delete_own_application(client, make_job, as_candidate):
    from app.core.auth import AuthenticatedUser, get_current_user
    from tests.conftest import TEST_RECRUITER

    client.app.dependency_overrides[get_current_user] = lambda: TEST_RECRUITER
    job = make_job()
    client.app.dependency_overrides[get_current_user] = lambda: as_candidate
    candidate = client.post(f"/api/jobs/{job['id']}/candidates", json={}).json()

    other_candidate = AuthenticatedUser(
        id="00000000-0000-0000-0000-000000000003",
        email="other@example.test",
        role="candidate",
    )
    client.app.dependency_overrides[get_current_user] = lambda: other_candidate
    denied = client.delete(f"/api/candidates/{candidate['id']}")
    assert denied.status_code == 404

    client.app.dependency_overrides[get_current_user] = lambda: as_candidate
    deleted = client.delete(f"/api/candidates/{candidate['id']}")

    assert deleted.status_code == 204
    assert client.get(f"/api/candidates/{candidate['id']}").status_code == 404


def test_recruiter_lists_hide_applications_without_documents(client, make_job):
    job = make_job()
    client.post(f"/api/jobs/{job['id']}/candidates", json={})

    assert client.get("/api/candidates").json() == []
    assert client.get(f"/api/jobs/{job['id']}/candidates").json() == []


def test_application_submission_requires_processed_resume(
    client, make_job, as_candidate, monkeypatch, tmp_path
):
    from app.core.auth import get_current_user
    from app.services import document_service
    from tests.helpers import CV_A_PAGES, build_pdf
    from tests.test_documents_api import FakeEmbeddingService
    from tests.conftest import TEST_RECRUITER

    client.app.dependency_overrides[get_current_user] = lambda: TEST_RECRUITER
    job = make_job()
    client.app.dependency_overrides[get_current_user] = lambda: as_candidate
    candidate = client.post(f"/api/jobs/{job['id']}/candidates", json={}).json()

    rejected = client.post(f"/api/candidate/{candidate['id']}/submit", json={})
    assert rejected.status_code == 409
    assert rejected.json()["detail"]["code"] == "CV_REQUIS"

    monkeypatch.setattr(document_service, "EmbeddingService", FakeEmbeddingService)
    pdf = build_pdf(tmp_path / "cv.pdf", CV_A_PAGES).read_bytes()
    uploaded = client.post(
        f"/api/candidates/{candidate['id']}/documents",
        files={"file": ("cv.pdf", pdf, "application/pdf")},
    )
    assert uploaded.status_code == 201
    assert uploaded.json()["processing_status"] == "traite"

    submitted = client.post(f"/api/candidate/{candidate['id']}/submit", json={})
    assert submitted.status_code == 200
    assert submitted.json()["application_status"] == "submitted"
    assert [item["id"] for item in client.get("/api/candidate/applications").json()] == [
        candidate["id"]
    ]


def test_recruiter_decision_is_visible_to_candidate(
    client, make_job, as_candidate, monkeypatch, tmp_path
):
    from app.core.auth import get_current_user
    from app.services import document_service
    from tests.helpers import CV_A_PAGES, build_pdf
    from tests.test_documents_api import FakeEmbeddingService
    from tests.conftest import TEST_RECRUITER

    client.app.dependency_overrides[get_current_user] = lambda: TEST_RECRUITER
    job = make_job()
    client.app.dependency_overrides[get_current_user] = lambda: as_candidate
    candidate = client.post(
        f"/api/jobs/{job['id']}/candidates",
        json={"display_name": "Compte candidat"},
    ).json()
    monkeypatch.setattr(document_service, "EmbeddingService", FakeEmbeddingService)
    pdf = build_pdf(tmp_path / "cv.pdf", CV_A_PAGES).read_bytes()
    upload = client.post(
        f"/api/candidates/{candidate['id']}/documents",
        files={"file": ("cv.pdf", pdf, "application/pdf")},
    )
    assert upload.status_code == 201

    client.app.dependency_overrides[get_current_user] = lambda: TEST_RECRUITER
    recruiter_list = client.get("/api/candidates")
    assert recruiter_list.status_code == 200
    assert [item["id"] for item in recruiter_list.json()] == [candidate["id"]]

    client.app.dependency_overrides[get_current_user] = lambda: as_candidate
    assert client.patch(
        f"/api/candidates/{candidate['id']}/status",
        json={"status": "accepted"},
    ).status_code == 403

    client.app.dependency_overrides[get_current_user] = lambda: TEST_RECRUITER
    decided = client.patch(
        f"/api/candidates/{candidate['id']}/status",
        json={"status": "accepted"},
    )
    assert decided.status_code == 200
    assert decided.json()["application_status"] == "accepted"

    client.app.dependency_overrides[get_current_user] = lambda: as_candidate
    visible = client.get("/api/candidate/applications")
    assert visible.status_code == 200
    assert visible.json()[0]["application_status"] == "accepted"
    notifications = client.get("/api/notifications")
    assert notifications.status_code == 200
    assert any(
        item["application_id"] == candidate["id"]
        and item["notification_type"] == "application_accepted"
        for item in notifications.json()
    )


def test_recruiter_rejection_notifies_candidate(client, make_job, as_candidate):
    from app.core.auth import get_current_user
    from tests.conftest import TEST_RECRUITER

    client.app.dependency_overrides[get_current_user] = lambda: TEST_RECRUITER
    job = make_job()
    client.app.dependency_overrides[get_current_user] = lambda: as_candidate
    candidate = client.post(
        f"/api/jobs/{job['id']}/candidates",
        json={"display_name": "Compte candidat"},
    ).json()

    client.app.dependency_overrides[get_current_user] = lambda: TEST_RECRUITER
    decided = client.patch(
        f"/api/candidates/{candidate['id']}/status",
        json={"status": "rejected"},
    )
    assert decided.status_code == 200

    client.app.dependency_overrides[get_current_user] = lambda: as_candidate
    notifications = client.get("/api/notifications")
    assert notifications.status_code == 200
    assert any(
        item["application_id"] == candidate["id"]
        and item["notification_type"] == "application_rejected"
        for item in notifications.json()
    )
