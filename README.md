# VectorCraft

Full-stack image-to-vector studio built with a **Python FastAPI** vectorization backend and a **React + TypeScript + Vite** interactive frontend.

## Architecture

- **Backend (`backend/`)**: Python 3.12 + FastAPI + NumPy + SciPy + Pillow
  - `POST /api/vectorize` — Perceptual redmean k-means++ quantization, edge-halo suppression, connected-component speckle cleanup, border flood-fill background detection, shared-boundary Vector Graph extraction, and Philip Schneider cubic Bezier curve fitting.
  - `POST /api/retrace/{job_id}` — Sub-second re-tracing from cached quantized grids when adjusting corner sharpness, curve smoothing, path precision, palette overrides (recolor/hide/merge), or background removal.
  - `POST /api/export/{job_id}/{format}` — Server-side generation of `svg`, AutoCAD R2000 `dxf`, native Vector `pdf` (1.4), and 2× supersampled clean `png`.
  - `GET /api/health` — Engine status and cache count.
  - `GET /api/docs` — Interactive OpenAPI / Swagger UI.
- **Frontend (`src/`)**: React + TypeScript + Vanilla CSS with synchronized zoom/pan Split Compare, Wireframe Outlines + Anchor Nodes, live Palette Editor, and Multi-Format Export Modal.

## Running Locally

### 1. Start the Python FastAPI Backend
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

### 2. Start the Frontend
```bash
npm install
npm run dev
```
The Vite dev server proxies `/api/*` requests directly to `http://127.0.0.1:8000`.

### 3. Run Backend Tests
```bash
cd backend
.venv/bin/pytest -v
```
