from flask import Blueprint, jsonify
from ..database import get_db
from ..config import Config

ai_bp = Blueprint("ai", __name__)

ACTIVE_STATUSES = {"TODO", "TODO TODAY", "IN PROGRESS"}


@ai_bp.route("/today", methods=["POST"])
def what_to_do_today():
    if not Config.ANTHROPIC_API_KEY:
        return jsonify({"error": "ANTHROPIC_API_KEY not configured"}), 503

    db = get_db()
    tasks = list(db.tasks.find(
        {"status": {"$in": list(ACTIVE_STATUSES)}, "archived": False, "parent_id": None},
        {"title": 1, "status": 1, "category": 1, "tags": 1, "notes_md": 1},
    ).sort("priority_order", 1))

    if not tasks:
        return jsonify({"schedule": "No active tasks found. Enjoy your free day!"})

    task_lines = []
    for t in tasks:
        tags = ", ".join(t.get("tags", []))
        line = f"- [{t['status']}] {t['title']}"
        if t.get("category"):
            line += f" (category: {t['category']})"
        if tags:
            line += f" [tags: {tags}]"
        if t.get("notes_md"):
            line += f"\n  Notes: {t['notes_md'][:200]}"
        task_lines.append(line)

    prompt = (
        "Here are my current tasks, ordered by priority:\n\n"
        + "\n".join(task_lines)
        + "\n\nPlease suggest a realistic hourly schedule for today to tackle these tasks. "
        "Group related tasks when it makes sense. Be practical and concise."
    )

    import anthropic
    client = anthropic.Anthropic(api_key=Config.ANTHROPIC_API_KEY)
    message = client.messages.create(
        model="claude-sonnet-4-6",
        max_tokens=1024,
        messages=[{"role": "user", "content": prompt}],
    )
    schedule = message.content[0].text
    return jsonify({"schedule": schedule})
