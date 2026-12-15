def test_create_and_list_jobs(client):
    payload = {
        "title": "Développeur Full Stack Python / React",
        "organization": "Entreprise Fictive",
        "description": "Conception d'applications web.",
        "required_criteria": ["Python", "FastAPI", "React", "SQL", "REST APIs"],
        "preferred_criteria": ["Docker"],
        "status": "ouverte",
    }
    created = client.post("/api/jobs", json=payload)
    assert created.status_code == 201
    job = created.json()
    assert job["id"]
    assert job["title"] == payload["title"]
    assert job["required_criteria"] == payload["required_criteria"]
    assert job["candidate_count"] == 0
    assert job["document_count"] == 0

    listed = client.get("/api/jobs")
    assert listed.status_code == 200
    assert [item["id"] for item in listed.json()] == [job["id"]]

    searched = client.get("/api/jobs", params={"q": "Full Stack"})
    assert searched.status_code == 200
    assert len(searched.json()) == 1

    filtered = client.get("/api/jobs", params={"status": "cloturee"})
    assert filtered.status_code == 200
    assert filtered.json() == []


def test_get_update_and_delete_job(client, make_job):
    job = make_job()

    fetched = client.get(f"/api/jobs/{job['id']}")
    assert fetched.status_code == 200
    assert fetched.json()["organization"] == "Entreprise Fictive"

    updated = client.put(
        f"/api/jobs/{job['id']}",
        json={"title": "Développeur Backend Python", "status": "en_pause"},
    )
    assert updated.status_code == 200
    assert updated.json()["title"] == "Développeur Backend Python"
    assert updated.json()["status"] == "en_pause"

    deleted = client.delete(f"/api/jobs/{job['id']}")
    assert deleted.status_code == 204
    assert client.get(f"/api/jobs/{job['id']}").status_code == 404


def test_unknown_job_returns_structured_404(client):
    response = client.get("/api/jobs/identifiant-inconnu")
    assert response.status_code == 404
    assert response.json()["detail"]["code"] == "OFFRE_INTROUVABLE"


def test_prohibited_criterion_is_rejected(client):
    response = client.post(
        "/api/jobs",
        json={
            "title": "Développeur Python",
            "organization": "Entreprise Fictive",
            "required_criteria": ["Python", "Femme"],
            "preferred_criteria": [],
        },
    )
    assert response.status_code == 422
    detail = response.json()["detail"]
    assert detail["code"] == "CRITERE_INTERDIT"
    assert detail["violations"]
    assert "genre" in detail["violations"][0]["categorie"].lower()


def test_prohibited_criterion_is_rejected_on_update(client, make_job):
    job = make_job()
    response = client.put(
        f"/api/jobs/{job['id']}",
        json={"required_criteria": ["Python", "Date de naissance"]},
    )
    assert response.status_code == 422
    assert response.json()["detail"]["code"] == "CRITERE_INTERDIT"


def test_invalid_payload_returns_structured_error(client):
    response = client.post(
        "/api/jobs",
        json={"title": "A", "organization": ""},
    )
    assert response.status_code == 422
    detail = response.json()["detail"]
    assert detail["code"] == "DONNEES_INVALIDES"
    assert detail["errors"]


def test_job_payload_contains_no_ranking_or_score(client, make_job):
    job = make_job()
    forbidden = {"score", "rank", "ranking", "recommendation", "suitability", "decision"}
    assert forbidden.isdisjoint(job.keys())
    for criterion in job["required_criteria"]:
        assert isinstance(criterion, str)


def test_criteria_suggestion_reports_missing_gemini_key(client):
    response = client.post(
        "/api/jobs/suggest-criteria",
        json={
            "title": "Développeur Python",
            "organization": "Entreprise Fictive",
            "description": "API REST",
        },
    )
    assert response.status_code == 503
    assert response.json()["detail"]["code"] == "GEMINI_INDISPONIBLE"
