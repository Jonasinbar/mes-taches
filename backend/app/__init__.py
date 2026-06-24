import os
from flask import Flask, send_from_directory
from flask_cors import CORS
from .config import Config
from .routes.tasks import tasks_bp
from .routes.settings import settings_bp
from .routes.attachments import attachments_bp
from .routes.ai import ai_bp


def create_app():
    app = Flask(__name__, static_folder="../../frontend/dist", static_url_path="")
    app.config.from_object(Config)
    origins = [o.strip() for o in Config.FRONTEND_URL.split(",") if o.strip()]
    CORS(app, resources={r"/api/*": {"origins": origins}})

    app.register_blueprint(tasks_bp, url_prefix="/api/tasks")
    app.register_blueprint(settings_bp, url_prefix="/api/settings")
    app.register_blueprint(attachments_bp, url_prefix="/api")
    app.register_blueprint(ai_bp, url_prefix="/api/ai")

    # Serve React SPA in production
    @app.route("/", defaults={"path": ""})
    @app.route("/<path:path>")
    def serve_spa(path):
        dist = os.path.join(app.root_path, "../../frontend/dist")
        dist = os.path.abspath(dist)
        if path and os.path.exists(os.path.join(dist, path)):
            return send_from_directory(dist, path)
        return send_from_directory(dist, "index.html")

    return app
