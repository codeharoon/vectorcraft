# VectorCraft

Full-stack image-to-vector studio, pre-processing & maker toolkit, and programmatic SEO converter platform built with a **Python FastAPI** backend and **React + TypeScript + Vite** frontend.

## Architecture

### Backend (`backend/` — Python 3.12 + FastAPI + NumPy + SciPy + Pillow)
- **Core Vectorizer API**:
  - `POST /api/vectorize` — Perceptual redmean k-means++ quantization, edge-halo suppression, speckle cleanup, border flood-fill background masking, shared-boundary Vector Graph extraction, and Philip Schneider cubic Bezier fitting.
  - `POST /api/retrace/{job_id}` — Fast re-tracing from cached quantized grids on curve/corner/palette/BG edits.
  - `POST /api/export/{job_id}/{format}` — Server-side `svg`, AutoCAD R2000 `dxf`, native Vector `pdf` (1.4), true PostScript `eps` (EPSF-3.0), and 2× supersampled clean `png`.
  - `GET /api/health` & `GET /api/docs` (Swagger UI).
- **Phase 1 Pre-Processing & Utility API (`/api/tools/*`)**:
  - `POST /api/tools/remove-background` — Outer flood-fill or global color-matched transparent PNG cutout with edge feathering.
  - `POST /api/tools/upscale-denoise` — 2×/4× Lanczos upscaling with edge-aware JPEG artifact denoising and unsharp masking.
  - `POST /api/tools/extract-palette` — Perceptual HEX/RGB/HSL palette extraction with CSS variables and downloadable SVG swatch strip.
  - `POST /api/tools/optimize-svg` — Strips editor metadata, XML comments, empty groups, and excessive decimal precision.
- **Phase 2 Maker, Print & Niche Converter API (`/api/tools/*`)**:
  - `POST /api/tools/signature-vectorize` — Adaptive paper-shadow normalization + transparent PNG + cubic Bezier SVG signature extraction.
  - `POST /api/tools/line-art` — Difference-of-Gaussians/Sobel Sketch outlines or Bold Stencil vectorization.
  - `POST /api/tools/halftone` — Vector SVG halftone dot, diamond, and engraving-line generator with configurable screen angles (0°–45°).
  - `POST /api/tools/favicon-preview`, `/api/tools/favicon-zip`, `/api/tools/favicon-ico` — Multi-resolution `favicon.ico` (16/32/48px), Apple Touch 180px, Android 192/512px, `site.webmanifest`, and HTML snippet ZIP packager.

### Frontend (`src/` — React + TypeScript + React Router + Vanilla CSS)
- **Core Studio (`/`)**: Synchronized zoom/pan Split Compare, Wireframe Outlines + Anchor Nodes, live Palette Editor, 5-format Export Modal (`SVG`, `PDF`, `EPS`, `DXF`, `PNG`), and **"Preview on Merch"** handoff.
- **Programmatic SEO Converter Routes (8 pages)**: `/png-to-svg`, `/jpg-to-svg`, `/webp-to-svg`, `/jpg-to-eps`, `/png-to-dxf`, `/cricut-svg`, `/laser-dxf`, `/logo-to-vector` — each with dynamic SEO tags, JSON-LD (`SoftwareApplication` + `FAQPage`), tailored presets, and `public/sitemap.xml`.
- **Utility & Maker Tools (`/tools` — 10 tools)**:
  - Phase 1: `/tools/background-remover`, `/tools/upscaler`, `/tools/palette-extractor`, `/tools/svg-optimizer`, `/tools/svg-to-png`
  - Phase 2: `/tools/signature-to-vector` (with interactive drawing pad), `/tools/photo-to-line-art`, `/tools/halftone-generator`, `/tools/favicon-generator`, `/tools/mockup-generator` (T-shirt, Coffee Mug, Business Card)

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
