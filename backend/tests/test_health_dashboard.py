def test_health_reports_real_service_state(client):
    response = client.get("/api/health")
    assert response.status_code == 200
    payload = response.json()

    assert payload["backend"]["status"] == "ok"
    assert payload["database"]["status"] == "ok"
    assert payload["database"]["type"] == "PostgreSQL Supabase"
    assert payload["chromadb"]["status"] == "ok"
    assert payload["chromadb"]["collection"] == "recruitment_documents"
    assert payload["assistant"]["available"] is False
    assert payload["embeddings"]["available"] is False
    assert payload["models"]["chat"]
    assert payload["models"]["embedding"]
    assert payload["rag"]["top_k"] >= 1
    assert payload["storage"]["status"] == "ok"
    assert payload["responsible_ai"]["automatic_ranking"] is False
    assert payload["responsible_ai"]["automatic_scoring"] is False
    assert payload["responsible_ai"]["automatic_decision"] is False
    assert payload["responsible_ai"]["human_validation_required"] is True


def test_dashboard_uses_database_values(client, make_job):
    empty = client.get("/api/dashboard")
    assert empty.status_code == 200
    assert empty.json()["metrics"]["total_jobs"] == 0
    assert empty.json()["metrics"]["total_candidates"] == 0

    job = make_job()
    candidate = client.post(f"/api/jobs/{job['id']}/candidates", json={}).json()
    assert candidate["candidate_reference"] == "CAND-001"

    response = client.get("/api/dashboard")
    assert response.status_code == 200
    payload = response.json()

    assert payload["metrics"]["total_jobs"] == 1
    assert payload["metrics"]["total_candidates"] == 1
    assert payload["metrics"]["total_documents"] == 0
    assert payload["metrics"]["processed_documents"] == 0
    assert payload["metrics"]["total_conversations"] == 0
    assert payload["recent_jobs"][0]["id"] == job["id"]
    assert payload["recent_jobs"][0]["candidate_count"] == 1
    assert payload["recent_candidates"][0]["id"] == candidate["id"]
    assert payload["recent_candidates"][0]["job_title"] == job["title"]
    assert payload["recent_candidates"][0]["document_count"] == 0
    assert payload["recent_candidates"][0]["processing_status"] == "aucun_document"
    assert payload["services"]["assistant_available"] is False
    assert payload["services"]["embedding_service_available"] is False
    assert payload["services"]["chroma_available"] is True
    assert payload["responsible_ai"]["human_validation_required"] is True
    assert payload["responsible_ai"]["automatic_ranking"] is False
    assert payload["responsible_ai"]["automatic_scoring"] is False
    assert payload["responsible_ai"]["automatic_decision"] is False
