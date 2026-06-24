# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Language

All UI text must be in **English**: labels, buttons, placeholders, error messages, tooltips, and any user-facing string.

Default status values: `TODO`, `TODO TODAY`, `IN PROGRESS`, `DONE`, `RECURRENT`.  
Default category values: `Work`, `Personal`.

## Commands

### Backend
```bash
cd backend
source venv/bin/activate
python run.py               # dev server on :5000
python -m pytest test_api.py -v   # run tests (uses mongomock, no real DB needed)
```

### Frontend
```bash
cd frontend
npm run dev     # Vite dev server on :5173, proxies /api to :5000
npm run build   # production build → frontend/dist/
```

### Run everything (production mode)
```bash
cd frontend && npm run build
cd ../backend && source venv/bin/activate
gunicorn "app:create_app()" -b 0.0.0.0:5000
```

## Architecture

**backend/**
- `app/__init__.py` — Flask factory, registers all blueprints, serves React SPA
- `app/database.py` — PyMongo singleton; seeds default settings on first run
- `app/config.py` — reads all config from `.env`
- `app/routes/tasks.py` — CRUD + subtasks + reorder + archive (`/api/tasks`)
- `app/routes/settings.py` — statuses/categories CRUD (`/api/settings`)
- `app/routes/attachments.py` — file upload/download, local or Cloudinary (`/api/tasks/:id/attachments`)
- `app/routes/ai.py` — builds prompt from active tasks, calls Claude API (`/api/ai/today`)

**frontend/src/**
- `api/client.js` — all fetch calls in one place
- `hooks/useTasks.js` — task CRUD state
- `hooks/useSettings.js` — settings state
- `hooks/useUrlState.js` — parse/serialize all view state (filters, sort, cols) to URL query params
- `components/TaskTable/` — main table view with drag-and-drop (dnd-kit), TanStack Table columns, FilterBar, ColumnToggle
- `components/TaskDetail/` — side panel, @uiw/react-md-editor for notes, file attachments, subtasks
- `components/Settings/` — modal to add/rename/delete statuses and categories
- `components/TodayModal/` — calls `/api/ai/today`, renders Claude's schedule
- `styles/variables.css` — all CSS custom properties for light/dark theme

## Key design decisions

- View state is in the URL (query params) — any URL can be bookmarked as a saved view.
- `priority_order` uses integer gaps (×1000); drag-and-drop calls `PATCH /api/tasks/reorder` with bulk updates.
- Subtasks are one level deep max; enforced in `tasks.py`.
- Archiving a parent cascades to subtasks; unarchiving does not cascade.
- `STORAGE_BACKEND=local` writes to `backend/uploads/`; `cloudinary` requires three env vars.
- `ANTHROPIC_API_KEY` must be in `backend/.env`; the key never reaches the browser.
