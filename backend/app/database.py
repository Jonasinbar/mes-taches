from pymongo import MongoClient
from .config import Config

_client = None
_db = None


def get_db():
    global _client, _db
    if _db is None:
        _client = MongoClient(Config.MONGO_URI)
        try:
            _db = _client.get_default_database()
        except Exception:
            # URI has no database name — fall back to "mes-taches"
            _db = _client["mes-taches"]
        _ensure_settings(_db)
    return _db


def _ensure_settings(db):
    """Seed default settings document if missing."""
    if db.settings.count_documents({}) == 0:
        db.settings.insert_one({
            "statuses": ["TODO", "TODO TODAY", "IN PROGRESS", "DONE", "RECURRENT"],
            "categories": ["Work", "Personal"],
        })
