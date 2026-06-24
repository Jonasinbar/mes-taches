from flask import Blueprint, request, jsonify
from bson import ObjectId
from bson.errors import InvalidId
from datetime import datetime, timezone
from ..database import get_db

tasks_bp = Blueprint("tasks", __name__)


def _serialize(doc):
    """Convert MongoDB doc to JSON-serializable dict."""
    doc["id"] = str(doc.pop("_id"))
    if doc.get("parent_id"):
        doc["parent_id"] = str(doc["parent_id"])
    if doc.get("created_at"):
        doc["created_at"] = doc["created_at"].isoformat()
    return doc


def _oid(id_str):
    try:
        return ObjectId(id_str)
    except (InvalidId, TypeError):
        return None


def _next_priority(db):
    last = db.tasks.find_one(
        {"parent_id": None, "archived": False},
        sort=[("priority_order", -1)]
    )
    return (last["priority_order"] + 1000) if last else 1000


@tasks_bp.route("", methods=["GET"])
def list_tasks():
    db = get_db()
    query = {}

    archived = request.args.get("archived", "false").lower() == "true"
    query["archived"] = archived

    # parent filter: "root" = top-level only, omit for all
    parent_filter = request.args.get("parent_filter", "root")
    if parent_filter == "root":
        query["parent_id"] = None

    if status := request.args.get("status"):
        query["status"] = {"$in": status.split(",")}

    if category := request.args.get("category"):
        query["category"] = {"$in": category.split(",")}

    if tags := request.args.get("tags"):
        query["tags"] = {"$all": tags.split(",")}

    if search := request.args.get("search"):
        query["title"] = {"$regex": search, "$options": "i"}

    # Custom field filters: params prefixed with "cf_"
    for key, val in request.args.items():
        if key.startswith("cf_"):
            if val.lower() == "true":
                query[f"custom.{key}"] = True
            elif val.lower() == "false":
                query[f"custom.{key}"] = False
            else:
                # $in works for both scalar ("select") and array ("multiselect")
                query[f"custom.{key}"] = {"$in": [val]}

    sort_by = request.args.get("sort_by", "priority_order")
    sort_dir = 1 if request.args.get("sort_dir", "asc") == "asc" else -1

    tasks = list(db.tasks.find(query).sort(sort_by, sort_dir))

    # Annotate each task with has_subtasks in one aggregation (avoids N+1 queries)
    task_ids = [t["_id"] for t in tasks]
    if task_ids:
        counts = {
            str(r["_id"]): r["count"]
            for r in db.tasks.aggregate([
                {"$match": {"parent_id": {"$in": task_ids}}},
                {"$group": {"_id": "$parent_id", "count": {"$sum": 1}}},
            ])
        }
    else:
        counts = {}
    for t in tasks:
        t["has_subtasks"] = counts.get(str(t["_id"]), 0) > 0

    return jsonify([_serialize(t) for t in tasks])


@tasks_bp.route("", methods=["POST"])
def create_task():
    db = get_db()
    data = request.get_json(force=True)

    if not data.get("title", "").strip():
        return jsonify({"error": "title is required"}), 400

    parent_id = None
    if pid := data.get("parent_id"):
        parent_oid = _oid(pid)
        if not parent_oid:
            return jsonify({"error": "invalid parent_id"}), 400
        parent = db.tasks.find_one({"_id": parent_oid})
        if not parent:
            return jsonify({"error": "parent task not found"}), 404
        if parent.get("parent_id"):
            return jsonify({"error": "subtasks cannot have subtasks"}), 400
        parent_id = parent_oid

    # Compute priority for top-level tasks
    priority = _next_priority(db) if parent_id is None else 0

    task = {
        "title": data["title"].strip(),
        "status": data.get("status", "TODO"),
        "category": data.get("category", ""),
        "tags": data.get("tags", []),
        "created_at": datetime.now(timezone.utc),
        "project_link": data.get("project_link", ""),
        "priority_order": data.get("priority_order", priority),
        "notes_md": data.get("notes_md", ""),
        "attachments": [],
        "archived": False,
        "parent_id": parent_id,
        "custom": data.get("custom", {}),
    }
    result = db.tasks.insert_one(task)
    task["_id"] = result.inserted_id
    return jsonify(_serialize(task)), 201


@tasks_bp.route("/<task_id>", methods=["GET"])
def get_task(task_id):
    db = get_db()
    oid = _oid(task_id)
    if not oid:
        return jsonify({"error": "invalid id"}), 400
    task = db.tasks.find_one({"_id": oid})
    if not task:
        return jsonify({"error": "not found"}), 404
    return jsonify(_serialize(task))


@tasks_bp.route("/<task_id>", methods=["PATCH"])
def update_task(task_id):
    db = get_db()
    oid = _oid(task_id)
    if not oid:
        return jsonify({"error": "invalid id"}), 400

    data = request.get_json(force=True)
    # Prevent changing parent_id through this route
    data.pop("_id", None)
    data.pop("id", None)
    data.pop("created_at", None)

    result = db.tasks.find_one_and_update(
        {"_id": oid},
        {"$set": data},
        return_document=True,
    )
    if not result:
        return jsonify({"error": "not found"}), 404
    return jsonify(_serialize(result))


@tasks_bp.route("/<task_id>", methods=["DELETE"])
def delete_task(task_id):
    db = get_db()
    oid = _oid(task_id)
    if not oid:
        return jsonify({"error": "invalid id"}), 400
    # Delete subtasks too
    db.tasks.delete_many({"parent_id": oid})
    result = db.tasks.delete_one({"_id": oid})
    if result.deleted_count == 0:
        return jsonify({"error": "not found"}), 404
    return jsonify({"ok": True})


@tasks_bp.route("/<task_id>/subtasks", methods=["GET"])
def list_subtasks(task_id):
    db = get_db()
    oid = _oid(task_id)
    if not oid:
        return jsonify({"error": "invalid id"}), 400
    subtasks = list(db.tasks.find({"parent_id": oid}).sort("created_at", 1))
    return jsonify([_serialize(t) for t in subtasks])


@tasks_bp.route("/<task_id>/subtasks", methods=["POST"])
def create_subtask(task_id):
    db = get_db()
    oid = _oid(task_id)
    if not oid:
        return jsonify({"error": "invalid id"}), 400
    parent = db.tasks.find_one({"_id": oid})
    if not parent:
        return jsonify({"error": "parent not found"}), 404
    if parent.get("parent_id"):
        return jsonify({"error": "subtasks cannot have subtasks"}), 400

    data = request.get_json(force=True)
    if not data.get("title", "").strip():
        return jsonify({"error": "title is required"}), 400

    subtask = {
        "title": data["title"].strip(),
        "status": data.get("status", "TODO"),
        "category": data.get("category", parent.get("category", "")),
        "tags": data.get("tags", []),
        "created_at": datetime.now(timezone.utc),
        "project_link": data.get("project_link", ""),
        "priority_order": 0,
        "notes_md": data.get("notes_md", ""),
        "attachments": [],
        "archived": False,
        "parent_id": oid,
        "custom": data.get("custom", {}),
    }
    result = db.tasks.insert_one(subtask)
    subtask["_id"] = result.inserted_id
    return jsonify(_serialize(subtask)), 201


@tasks_bp.route("/reorder", methods=["PATCH"])
def reorder_tasks():
    """Body: [{ id, priority_order }, ...]"""
    db = get_db()
    items = request.get_json(force=True)
    if not isinstance(items, list):
        return jsonify({"error": "expected a list"}), 400

    for item in items:
        oid = _oid(item.get("id"))
        if oid and isinstance(item.get("priority_order"), (int, float)):
            db.tasks.update_one({"_id": oid}, {"$set": {"priority_order": item["priority_order"]}})

    return jsonify({"ok": True})


@tasks_bp.route("/<task_id>/archive", methods=["PATCH"])
def toggle_archive(task_id):
    db = get_db()
    oid = _oid(task_id)
    if not oid:
        return jsonify({"error": "invalid id"}), 400

    task = db.tasks.find_one({"_id": oid})
    if not task:
        return jsonify({"error": "not found"}), 404

    new_state = not task.get("archived", False)
    db.tasks.update_one({"_id": oid}, {"$set": {"archived": new_state}})

    # Archive subtasks together with parent (cascade)
    if new_state and not task.get("parent_id"):
        db.tasks.update_many({"parent_id": oid}, {"$set": {"archived": new_state}})

    task["archived"] = new_state
    task["_id"] = oid
    return jsonify(_serialize(task))
