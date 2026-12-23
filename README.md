# VectorCraft

**100% Free, Zero-API-Key** image-to-vector studio, cleanup & maker toolkit, and programmatic SEO converter platform built with **Python FastAPI** and **React + TypeScript + Vite**. Runs entirely on your own server with **\$0 per-use external API cost**.

## Platform Highlights (26 Indexable URLs)

### Core Studio (`/`) & 12 Programmatic SEO Converter Routes
Each route ships with dynamic `<title>`, meta description, canonical tag, JSON-LD (`SoftwareApplication` + `FAQPage`), `public/sitemap.xml`, and pre-configured studio presets:
- **Raster → Vector Formats**: `/png-to-svg`, `/jpg-to-svg`, `/webp-to-svg`, `/gif-to-svg`, `/bmp-to-svg`, `/jpg-to-eps`, `/png-to-eps`, `/png-to-pdf`, `/png-to-dxf`
- **Maker & Brand Use Cases**: `/cricut-svg`, `/laser-dxf`, `/logo-to-vector`

### 12 Free Standalone Utility & Maker Tools (`/tools`)
- **Pre-Processing**: Background Remover (`/tools/background-remover`), Logo Upscaler & Denoiser (`/tools/upscaler`), Color Palette Extractor (`/tools/palette-extractor`) — all with **Send to Vectorizer** handoff
- **SVG & Developer Tools**: SVG Editor & Color Swapper (`/tools/svg-editor`), SVG Optimizer & Minifier (`/tools/svg-optimizer`), SVG to PNG Custom DPI (`/tools/svg-to-png`), Favicon & App Icon Pack `.ZIP`/`.ICO` (`/tools/favicon-generator`)
- **Maker, Print & Bulk Tools**: Batch Image Vectorizer `.ZIP` (`/tools/batch-vectorizer`), Signature to Vector (`/tools/signature-to-vector`), Photo to Line Art & Stencil (`/tools/photo-to-line-art`), Halftone Dot Generator (`/tools/halftone-generator`), Logo Merch Mockup Studio (`/tools/mockup-generator`)

## Deploy on Contabo Cloud VPS (3 Minutes)

Works smoothly on **Contabo Cloud VPS 4** (4 vCPU / 8 GB RAM — ~\$6.93/mo) with zero external API keys:

```bash
# 1. Install Docker & Compose plugin on Ubuntu 24.04
curl -fsSL https://get.docker.com | sh

# 2. Clone your repository
git clone https://github.com/codeharoon/vectorcraft.git
cd vectorcraft
cp .env.example .env

# 3. Build & launch Nginx (React SPA) + Python FastAPI backend
docker compose up -d --build

# 4. Verify health
curl http://127.0.0.1/api/health
```

Point your domain DNS (e.g., via Cloudflare with Free Full SSL) to your Contabo VPS IPv4 address and your full 26-route VectorCraft site is live!

## Local Development

```bash
# Terminal 1 — Python FastAPI backend
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000

# Terminal 2 — React + Vite frontend
npm install
npm run dev
```

## Automated Tests

```bash
# Backend pytest suite (14 tests)
PYTHONPATH=backend backend/.venv/bin/pytest -v backend/tests/test_api.py

# Frontend TypeScript check & production build
npm run build
```
