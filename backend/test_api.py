"""Quick smoke test using mongomock — no real MongoDB needed."""
import json
import mongomock
import pytest

# Patch pymongo before importing app
import unittest.mock as mock
patcher = mock.patch("pymongo.MongoClient", mongomock.MongoClient)
patcher.start()

from app import create_app


@pytest.fixture
def client():
    app = create_app()
    app.config["TESTING"] = True
    with app.test_client() as c:
        yield c


def test_settings_defaults(client):
    r = client.get("/api/settings")
    assert r.status_code == 200
    data = r.get_json()
    assert "TODO" in data["statuses"]
    assert "Work" in data["categories"]


def test_create_and_list_task(client):
    r = client.post("/api/tasks", json={"title": "Test task", "status": "TODO"})
    assert r.status_code == 201
    task = r.get_json()
    assert task["title"] == "Test task"
    assert task["id"]

    r2 = client.get("/api/tasks")
    assert r2.status_code == 200
    tasks = r2.get_json()
    assert any(t["id"] == task["id"] for t in tasks)


def test_update_task(client):
    r = client.post("/api/tasks", json={"title": "Update me"})
    task_id = r.get_json()["id"]
    r2 = client.patch(f"/api/tasks/{task_id}", json={"status": "IN PROGRESS"})
    assert r2.status_code == 200
    assert r2.get_json()["status"] == "IN PROGRESS"


def test_delete_task(client):
    r = client.post("/api/tasks", json={"title": "Delete me"})
    task_id = r.get_json()["id"]
    r2 = client.delete(f"/api/tasks/{task_id}")
    assert r2.status_code == 200
    r3 = client.get(f"/api/tasks/{task_id}")
    assert r3.status_code == 404


def test_subtask_creation(client):
    parent = client.post("/api/tasks", json={"title": "Parent"}).get_json()
    r = client.post(f"/api/tasks/{parent['id']}/subtasks", json={"title": "Child"})
    assert r.status_code == 201
    child = r.get_json()
    assert child["parent_id"] == parent["id"]


def test_no_sub_subtask(client):
    parent = client.post("/api/tasks", json={"title": "P"}).get_json()
    child = client.post(f"/api/tasks/{parent['id']}/subtasks", json={"title": "C"}).get_json()
    r = client.post(f"/api/tasks/{child['id']}/subtasks", json={"title": "Grandchild"})
    assert r.status_code == 400


def test_archive_cascades(client):
    parent = client.post("/api/tasks", json={"title": "Parent"}).get_json()
    child_r = client.post(f"/api/tasks/{parent['id']}/subtasks", json={"title": "Child"})
    child_id = child_r.get_json()["id"]

    client.patch(f"/api/tasks/{parent['id']}/archive")
    r = client.get(f"/api/tasks/{child_id}")
    assert r.get_json()["archived"] is True


def test_reorder(client):
    t1 = client.post("/api/tasks", json={"title": "T1"}).get_json()
    t2 = client.post("/api/tasks", json={"title": "T2"}).get_json()
    r = client.patch("/api/tasks/reorder", json=[
        {"id": t1["id"], "priority_order": 5000},
        {"id": t2["id"], "priority_order": 1000},
    ])
    assert r.status_code == 200
    t1_updated = client.get(f"/api/tasks/{t1['id']}").get_json()
    assert t1_updated["priority_order"] == 5000


def test_settings_update(client):
    r = client.patch("/api/settings", json={"categories": ["Work", "Personal", "Side Project"]})
    assert r.status_code == 200
    assert "Side Project" in r.get_json()["categories"]


def test_custom_fields_settings(client):
    fields = [
        {"id": "cf_aaa", "name": "Due Date", "type": "date", "options": [], "order": 0},
        {"id": "cf_bbb", "name": "Effort", "type": "select", "options": ["Low", "High"], "order": 1},
    ]
    r = client.patch("/api/settings", json={"custom_fields": fields})
    assert r.status_code == 200
    data = r.get_json()
    assert len(data["custom_fields"]) == 2
    assert data["custom_fields"][0]["id"] == "cf_aaa"
    assert data["custom_fields"][1]["options"] == ["Low", "High"]


def test_custom_field_on_task(client):
    # Store and retrieve a custom field value
    task = client.post("/api/tasks", json={
        "title": "CF Task",
        "custom": {"cf_aaa": "2026-07-01", "cf_bbb": "High"},
    }).get_json()
    assert task["custom"]["cf_aaa"] == "2026-07-01"
    assert task["custom"]["cf_bbb"] == "High"

    # Update a custom field via dot-notation key
    updated = client.patch(f"/api/tasks/{task['id']}", json={"custom.cf_bbb": "Low"}).get_json()
    assert updated["custom"]["cf_bbb"] == "Low"
    assert updated["custom"]["cf_aaa"] == "2026-07-01"  # other field untouched


def test_custom_field_filter(client):
    client.post("/api/tasks", json={"title": "T High", "custom": {"cf_bbb": "High"}})
    client.post("/api/tasks", json={"title": "T Low",  "custom": {"cf_bbb": "Low"}})
    r = client.get("/api/tasks?cf_bbb=High")
    tasks = r.get_json()
    assert all(t["custom"].get("cf_bbb") == "High" for t in tasks)
    assert len(tasks) == 1


def test_delete_column_does_not_break_tasks(client):
    # Create task with custom field, then remove the field definition
    task = client.post("/api/tasks", json={
        "title": "Orphan CF",
        "custom": {"cf_zzz": "some value"},
    }).get_json()
    # Remove the field from settings (simulate column deletion)
    client.patch("/api/settings", json={"custom_fields": []})
    # Task is still accessible
    r = client.get(f"/api/tasks/{task['id']}")
    assert r.status_code == 200
    # Orphaned value still there in DB but ignored by UI
    assert r.get_json()["custom"]["cf_zzz"] == "some value"
