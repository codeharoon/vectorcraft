# VectorCraft

Full-stack image-to-vector studio, pre-processing toolkit, and programmatic SEO converter platform built with a **Python FastAPI** backend and **React + TypeScript + Vite** frontend.

## Architecture

### Backend (`backend/` — Python 3.12 + FastAPI + NumPy + SciPy + Pillow)
- **Core Vectorizer API**:
  - `POST /api/vectorize` — Perceptual redmean k-means++ quantization, edge-halo suppression, speckle cleanup, border flood-fill background masking, shared-boundary Vector Graph extraction, and Philip Schneider cubic Bezier fitting.
  - `POST /api/retrace/{job_id}` — Fast re-tracing from cached quantized grids on curve/corner/palette/BG edits.
  - `POST /api/export/{job_id}/{format}` — Server-side `svg`, AutoCAD R2000 `dxf`, native Vector `pdf` (1.4), and 2× supersampled clean `png`.
  - `GET /api/health` & `GET /api/docs` (Swagger UI).
- **Phase 1 Pre-Processing & Utility API (`/api/tools/*`)**:
  - `POST /api/tools/remove-background` — Outer flood-fill or global color-matched transparent PNG cutout with edge feathering.
  - `POST /api/tools/upscale-denoise` — 2×/4× Lanczos upscaling with edge-aware JPEG artifact denoising and unsharp masking.
  - `POST /api/tools/extract-palette` — Perceptual HEX/RGB/HSL palette extraction with CSS variables and downloadable SVG swatch strip.
  - `POST /api/tools/optimize-svg` — Strips editor metadata, XML comments, empty groups, and excessive decimal precision.

### Frontend (`src/` — React + TypeScript + React Router + Vanilla CSS)
- **Core Studio (`/`)**: Synchronized zoom/pan Split Compare, Wireframe Outlines + Anchor Nodes, live Palette Editor, and Multi-Format Export Modal.
- **Programmatic SEO Converter Routes**: `/png-to-svg`, `/jpg-to-svg`, `/webp-to-svg`, `/png-to-dxf`, `/cricut-svg`, `/laser-dxf`, `/logo-to-vector` — each with dynamic `<title>`, meta description, canonical URL, JSON-LD `SoftwareApplication` + `FAQPage` schema, pre-configured studio presets, and `public/sitemap.xml`.
- **Phase 1 Utility Tools (`/tools`)**:
  - `/tools/background-remover` (with **Send to Vectorizer** handoff)
  - `/tools/upscaler` (with **Send to Vectorizer** handoff)
  - `/tools/palette-extractor` (with **Vectorize with Palette** handoff)
  - `/tools/svg-optimizer`
  - `/tools/svg-to-png` (72–600 DPI + transparent/solid fill)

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

### 3. Run Backend Tests
```bash
PYTHONPATH=backend backend/.venv/bin/pytest -v backend/tests/test_api.py
```
