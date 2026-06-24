import os
import uuid
from flask import Blueprint, request, jsonify, send_from_directory, current_app
from bson import ObjectId
from bson.errors import InvalidId
from datetime import datetime, timezone
from ..database import get_db
from ..config import Config

attachments_bp = Blueprint("attachments", __name__)

ALLOWED_EXTENSIONS = {
    "pdf", "doc", "docx", "xls", "xlsx", "ppt", "pptx",
    "txt", "md", "png", "jpg", "jpeg", "gif", "zip",
}


def _allowed(filename):
    return "." in filename and filename.rsplit(".", 1)[1].lower() in ALLOWED_EXTENSIONS


def _oid(id_str):
    try:
        return ObjectId(id_str)
    except (InvalidId, TypeError):
        return None


@attachments_bp.route("/tasks/<task_id>/attachments", methods=["POST"])
def upload(task_id):
    db = get_db()
    oid = _oid(task_id)
    if not oid:
        return jsonify({"error": "invalid id"}), 400
    task = db.tasks.find_one({"_id": oid})
    if not task:
        return jsonify({"error": "task not found"}), 404

    if "file" not in request.files:
        return jsonify({"error": "no file provided"}), 400
    file = request.files["file"]
    if not file.filename:
        return jsonify({"error": "empty filename"}), 400
    if not _allowed(file.filename):
        return jsonify({"error": "file type not allowed"}), 400

    ext = file.filename.rsplit(".", 1)[1].lower()
    stored_name = f"{uuid.uuid4().hex}.{ext}"

    if Config.STORAGE_BACKEND == "cloudinary":
        import cloudinary.uploader
        result = cloudinary.uploader.upload(
            file,
            public_id=stored_name,
            resource_type="raw",
        )
        url = result["secure_url"]
    else:
        upload_dir = os.path.join(current_app.root_path, "..", Config.UPLOAD_FOLDER)
        upload_dir = os.path.abspath(upload_dir)
        os.makedirs(upload_dir, exist_ok=True)
        file.save(os.path.join(upload_dir, stored_name))
        url = f"{request.host_url.rstrip('/')}/api/attachments/{stored_name}"

    attachment = {
        "filename": stored_name,
        "original_name": file.filename,
        "url": url,
        "size": request.content_length or 0,
        "uploaded_at": datetime.now(timezone.utc).isoformat(),
    }
    db.tasks.update_one({"_id": oid}, {"$push": {"attachments": attachment}})
    return jsonify(attachment), 201


@attachments_bp.route("/attachments/<filename>", methods=["GET"])
def download(filename):
    upload_dir = os.path.join(current_app.root_path, "..", Config.UPLOAD_FOLDER)
    upload_dir = os.path.abspath(upload_dir)
    return send_from_directory(upload_dir, filename)


@attachments_bp.route("/tasks/<task_id>/attachments/<filename>", methods=["DELETE"])
def delete_attachment(task_id, filename):
    db = get_db()
    oid = _oid(task_id)
    if not oid:
        return jsonify({"error": "invalid id"}), 400

    db.tasks.update_one({"_id": oid}, {"$pull": {"attachments": {"filename": filename}}})

    if Config.STORAGE_BACKEND != "cloudinary":
        upload_dir = os.path.join(current_app.root_path, "..", Config.UPLOAD_FOLDER)
        path = os.path.abspath(os.path.join(upload_dir, filename))
        # Safety: only delete files inside upload_dir
        if os.path.commonpath([path, os.path.abspath(upload_dir)]) == os.path.abspath(upload_dir):
            if os.path.exists(path):
                os.remove(path)

    return jsonify({"ok": True})
