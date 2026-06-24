# My Tasks

Personal task management web app. Flask backend + MongoDB + React frontend.

## Prerequisites

- Python 3.9+
- Node.js 18+
- A MongoDB instance (local or Atlas)

---

## Local development

### 1. Start MongoDB

**Option A — Docker (quickest)**
```bash
docker run -d -p 27017:27017 --name mongo mongo:7
```

**Option B — Homebrew**
```bash
brew install mongodb-community && brew services start mongodb-community
```

**Option C — MongoDB Atlas (free cloud)**  
Create a free cluster at [cloud.mongodb.com](https://cloud.mongodb.com), then copy the connection URI.

---

### 2. Backend

```bash
cd backend
python3 -m venv venv && source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env   # then edit .env with your values
python run.py
```

Flask runs on `http://localhost:5000`.

---

### 3. Frontend (dev server)

In a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Vite runs on `http://localhost:5173` and proxies `/api` to Flask.

---

## Environment variables (`backend/.env`)

| Variable | Description | Default |
|---|---|---|
| `MONGO_URI` | MongoDB connection string | `mongodb://localhost:27017/mes-taches` |
| `FLASK_SECRET_KEY` | Session secret | `dev-secret` |
| `STORAGE_BACKEND` | `local` or `cloudinary` | `local` |
| `ANTHROPIC_API_KEY` | For "What to do today" feature | _(empty — feature disabled until set)_ |
| `CLOUDINARY_CLOUD_NAME` | Required if `STORAGE_BACKEND=cloudinary` | |
| `CLOUDINARY_API_KEY` | | |
| `CLOUDINARY_API_SECRET` | | |

**Adding your Anthropic key**: set `ANTHROPIC_API_KEY=sk-ant-...` in `backend/.env` and restart the backend. The key is never sent to the browser.

---

## Production build (Flask serves everything)

```bash
# Build React
cd frontend && npm run build

# Run Flask (serves frontend/dist + API)
cd ../backend
source venv/bin/activate
gunicorn "app:create_app()" -b 0.0.0.0:5000
```

---

## Deploying for free

### Backend — Render

1. Push the repo to GitHub.
2. Create a new **Web Service** on [render.com](https://render.com):
   - **Build command**: `cd frontend && npm install && npm run build && cd ../backend && pip install -r requirements.txt`
   - **Start command**: `cd backend && gunicorn "app:create_app()" -b 0.0.0.0:$PORT`
   - **Root directory**: leave blank (repo root)
3. Add all environment variables from `.env.example` in the Render dashboard.

### Database — MongoDB Atlas (free tier)

1. Create a free **M0** cluster at [cloud.mongodb.com](https://cloud.mongodb.com).
2. Create a database user and whitelist `0.0.0.0/0` (or Render's IP range).
3. Copy the connection string (format: `mongodb+srv://user:pass@cluster.mongodb.net/mes-taches`) and set it as `MONGO_URI` in Render.

### File attachments on Render

Render's filesystem is **ephemeral** — uploaded files are lost on redeploy. For persistent attachments:

1. Create a free [Cloudinary](https://cloudinary.com) account.
2. Set `STORAGE_BACKEND=cloudinary` and fill the three `CLOUDINARY_*` variables.

If you only use the app locally, `STORAGE_BACKEND=local` is fine.

---

## Design choices

- Subtasks are one level deep only; the backend rejects creating a subtask of a subtask.
- Archiving a parent task cascades to its subtasks. Unarchiving a parent does **not** automatically unarchive subtasks (to avoid accidentally restoring completed work).
- View state (filters, sort, visible columns, archived toggle) is encoded in the URL as query params so any URL can be bookmarked as a saved view.
- `priority_order` uses integer gaps of 1000 so drag-and-drop insertions rarely need a full rewrite.
