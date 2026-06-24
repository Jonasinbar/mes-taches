from flask import Blueprint, request, jsonify
from ..database import get_db

settings_bp = Blueprint("settings", __name__)


@settings_bp.route("", methods=["GET"])
def get_settings():
    db = get_db()
    doc = db.settings.find_one({}, {"_id": 0})
    return jsonify(doc)


@settings_bp.route("", methods=["PATCH"])
def update_settings():
    db = get_db()
    data = request.get_json(force=True)
    allowed = {}
    if "statuses" in data and isinstance(data["statuses"], list):
        allowed["statuses"] = [str(s) for s in data["statuses"]]
    if "categories" in data and isinstance(data["categories"], list):
        allowed["categories"] = [str(c) for c in data["categories"]]
    if "custom_fields" in data and isinstance(data["custom_fields"], list):
        # Each field: {id, name, type, options?, order?}
        fields = []
        for f in data["custom_fields"]:
            if f.get("id") and f.get("name") and f.get("type"):
                fields.append({
                    "id": f["id"],
                    "name": f["name"],
                    "type": f["type"],
                    "options": f.get("options", []),
                    "order": f.get("order", 0),
                })
        allowed["custom_fields"] = fields
    if not allowed:
        return jsonify({"error": "nothing to update"}), 400
    db.settings.update_one({}, {"$set": allowed}, upsert=True)
    doc = db.settings.find_one({}, {"_id": 0})
    return jsonify(doc)
