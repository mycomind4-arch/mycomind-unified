"""Tests for the Research and Engineering Lab orchestration and sandbox."""
import json


def setup_lab(tmp_path, monkeypatch):
    from app import db
    from app.config import cfg
    monkeypatch.setattr(cfg, "data_dir", tmp_path / "data")
    monkeypatch.setattr(cfg, "db_path", tmp_path / "data" / "agent.db")
    monkeypatch.setattr(cfg, "workspace", tmp_path / "workspace")
    db._conn = None
    db.init_db()
    return db


def test_mission_queue_prioritizes_evidence_weighted_usefulness(tmp_path, monkeypatch):
    from app import tools
    setup_lab(tmp_path, monkeypatch)
    mission = json.loads(tools.run("lab_create_mission", {
        "title": "Improve agent reliability", "goal": "Reduce avoidable task failures"
    }, {}))
    low = json.loads(tools.run("lab_add_work_item", {
        "mission_id": mission["id"], "title": "Minor polish", "problem": "Cosmetic issue",
        "impact": 1, "frequency": 1, "confidence": 5, "effort": 2, "risk": 1,
        "evidence": "One isolated report"
    }, {}))
    high = json.loads(tools.run("lab_add_work_item", {
        "mission_id": mission["id"], "title": "Fix repeated crash", "problem": "Blocks task completion",
        "impact": 5, "frequency": 5, "confidence": 5, "effort": 2, "risk": 1,
        "evidence": "Reproduced in multiple runs"
    }, {}))
    queue = json.loads(tools.run("lab_prioritized_queue", {"mission_id": mission["id"]}, {}))
    assert queue[0]["id"] == high["id"]
    assert queue[-1]["id"] == low["id"]
    assert queue[0]["usefulness_score"] > queue[-1]["usefulness_score"]


def test_specialists_are_read_only_and_reports_become_shared_memory(tmp_path, monkeypatch):
    from app import tools
    setup_lab(tmp_path, monkeypatch)
    mission = json.loads(tools.run("lab_create_mission", {
        "title": "Test specialist panel", "goal": "Review a feature"
    }, {}))
    calls = []

    def fake_run_task(task, depth=1, allowed=None):
        calls.append((task, allowed))
        assert allowed is not None
        assert "run_shell" not in allowed
        return "Assessment: useful. Evidence: fixture. Unknown: live verification."

    monkeypatch.setattr("app.agent.run_task", fake_run_task)
    result = json.loads(tools.run("lab_run_specialists", {"mission_id": mission["id"]}, {}))
    assert len(result["reviews"]) == 4
    assert {r["role"] for r in result["reviews"]} == {"research", "engineering", "testing", "security"}
    assert len(calls) == 4
    memory = json.loads(tools.run("lab_shared_memory_search", {"query": "fixture verification"}, {}))
    assert len(memory) == 4


def test_simulation_is_virtual_and_assertions_are_recorded(tmp_path, monkeypatch):
    from app import tools
    setup_lab(tmp_path, monkeypatch)
    host_file = tmp_path / "real.txt"
    host_file.write_text("untouched")
    sim = json.loads(tools.run("lab_create_simulation", {"name": "API migration rehearsal"}, {}))
    result = json.loads(tools.run("lab_run_simulation", {
        "simulation_id": sim["id"],
        "actions": [{"op": "write", "path": "src/config.json", "content": '{"mode":"safe"}'},
                    {"op": "append", "path": "src/config.json", "content": "\n"}],
        "assertions": [{"type": "exists", "path": "src/config.json"},
                       {"type": "contains", "path": "src/config.json", "value": '"mode":"safe"'},
                       {"type": "missing", "path": "src/absent.py"}]
    }, {}))
    assert result["assertions_passed"] == 3
    assert result["run"]["passed"] is True
    assert host_file.read_text() == "untouched"
    inspected = json.loads(tools.run("lab_simulation_inspect", {"simulation_id": sim["id"]}, {}))
    assert inspected["simulation"]["virtual_files"]["src/config.json"].endswith("\n")
    assert len(inspected["runs"]) == 1


def test_simulation_rejects_traversal_without_persisting_changes(tmp_path, monkeypatch):
    from app import tools
    setup_lab(tmp_path, monkeypatch)
    sim = json.loads(tools.run("lab_create_simulation", {"name": "Traversal test"}, {}))
    result = tools.run("lab_run_simulation", {
        "simulation_id": sim["id"],
        "actions": [{"op": "write", "path": "../escape.txt", "content": "no"}]
    }, {})
    assert result.startswith("ERROR:")
    inspected = json.loads(tools.run("lab_simulation_inspect", {"simulation_id": sim["id"]}, {}))
    assert inspected["simulation"]["virtual_files"] == {}
    assert inspected["runs"] == []


def test_lesson_is_saved_in_shared_memory_and_knowledge_base(tmp_path, monkeypatch):
    from app import db, tools
    setup_lab(tmp_path, monkeypatch)
    mission = json.loads(tools.run("lab_create_mission", {
        "title": "Capture lessons", "goal": "Preserve experiment outcomes"
    }, {}))
    lesson = json.loads(tools.run("lab_record_lesson", {
        "mission_id": mission["id"], "title": "Timeout handling",
        "lesson": "Bound retries and report the last failure.",
        "evidence": "Regression fixture passed", "outcome": "successful"
    }, {}))
    assert lesson["outcome"] == "successful"
    memory = json.loads(tools.run("lab_shared_memory_search", {"query": "Bound retries"}, {}))
    assert memory[0]["id"] == lesson["id"]
    assert db.kb_docs()


def test_shared_memory_search_includes_discovery_and_evolution_records(tmp_path, monkeypatch):
    from app import tools
    setup_lab(tmp_path, monkeypatch)
    mission = json.loads(tools.run("discovery_create_mission", {
        "title": "Verify retry behavior", "question": "Do bounded retries recover?"
    }, {}))
    hypothesis = json.loads(tools.run("discovery_record_hypothesis", {
        "mission_id": mission["id"], "claim": "Bounded retries recover transient failures",
        "falsification_test": "Inject repeated transient errors"
    }, {}))
    experiment = json.loads(tools.run("discovery_record_experiment", {
        "hypothesis_id": hypothesis["id"], "method": "Inject transient failures",
        "result": "Recovered after two attempts", "outcome": "supports",
        "evidence": "Fixture log: retry recovered"
    }, {}))
    results = json.loads(tools.run("lab_shared_memory_search", {
        "query": "transient recovered"
    }, {}))
    assert any(row["id"] == experiment["id"] for row in results)


def test_unified_dashboard_includes_capability_pipeline(tmp_path, monkeypatch):
    from app import tools
    setup_lab(tmp_path, monkeypatch)
    mission = json.loads(tools.run("lab_create_mission", {
        "title": "Unified status", "goal": "Track all engineering work"
    }, {}))
    capability = json.loads(tools.run("capability_propose", {
        "name": "Structured test runner", "problem": "No repeatable test harness",
        "behavior": "Run bounded isolated tests", "acceptance_criteria": "Fixtures pass"
    }, {}))
    dashboard = json.loads(tools.run("lab_dashboard", {"mission_id": mission["id"]}, {}))
    assert dashboard["missions"][0]["id"] == mission["id"]
    assert dashboard["capability_pipeline"][0]["id"] == capability["id"]
    assert "simulations" in dashboard and "evolution_outcomes" in dashboard


def test_lab_dashboard_tool_returns_persistent_mission_data(tmp_path, monkeypatch):
    from app import tools
    setup_lab(tmp_path, monkeypatch)
    mission = json.loads(tools.run("lab_create_mission", {
        "title": "Dashboard tool", "goal": "Expose persisted Lab state"
    }, {}))
    payload = json.loads(tools.run("lab_dashboard", {"mission_id": mission["id"], "limit": 50}, {}))
    assert payload["missions"][0]["id"] == mission["id"]
    assert "capability_pipeline" in payload
    assert "guardrails" in payload
