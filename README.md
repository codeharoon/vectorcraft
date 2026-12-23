# VectorCraft

**100% Free, Zero-API-Key** image-to-vector studio, cleanup & maker toolkit, and programmatic SEO/AEO converter platform built with **Next.js (App Router SSR/SSG)** and **Python FastAPI**. Runs entirely on your own server with **\$0 per-use external API cost**.

## SEO & AEO Architecture (26 Pre-Rendered URLs)
- **Full Next.js App Router SSG/SSR**: Every converter route (`/png-to-svg`, `/cricut-svg`, `/laser-dxf`, etc.) and tool route (`/tools/*`) outputs complete crawlable HTML with `<title>`, `<meta name="description">`, OpenGraph, canonical URL, `<h1>`, workflow, FAQs, and Schema.org JSON-LD (`SoftwareApplication` with `"price": "0"`, `HowTo`, and `FAQPage`).
- **Dynamic Crawl Files**: Native `/sitemap.xml` (`src/app/sitemap.ts`), `/robots.txt` (`src/app/robots.ts`), and `/llms.txt` (`public/llms.txt`) for Google, Bing, ChatGPT Search, Perplexity, and Gemini.

### Core Studio (`/`) & 12 Programmatic SEO Converter Routes
- **Raster → Vector Formats**: `/png-to-svg`, `/jpg-to-svg`, `/webp-to-svg`, `/gif-to-svg`, `/bmp-to-svg`, `/jpg-to-eps`, `/png-to-eps`, `/png-to-pdf`, `/png-to-dxf`
- **Maker & Brand Use Cases**: `/cricut-svg`, `/laser-dxf`, `/logo-to-vector`

### 12 Free Standalone Utility & Maker Tools (`/tools`)
- **Pre-Processing**: Background Remover (`/tools/background-remover`), Logo Upscaler & Denoiser (`/tools/upscaler`), Color Palette Extractor (`/tools/palette-extractor`) — with **Send to Vectorizer** handoff
- **SVG & Developer Tools**: SVG Editor & Color Swapper (`/tools/svg-editor`), SVG Optimizer & Minifier (`/tools/svg-optimizer`), SVG to PNG Custom DPI (`/tools/svg-to-png`), Favicon & App Icon Pack `.ZIP`/`.ICO` (`/tools/favicon-generator`)
- **Maker, Print & Bulk Tools**: Batch Image Vectorizer `.ZIP` (`/tools/batch-vectorizer`), Signature to Vector (`/tools/signature-to-vector`), Photo to Line Art & Stencil (`/tools/photo-to-line-art`), Halftone Dot Generator (`/tools/halftone-generator`), Logo Merch Mockup Studio (`/tools/mockup-generator`)

## Deploy on Contabo Cloud VPS (3 Minutes)

Runs smoothly on **Contabo Cloud VPS 4** (4 vCPU / 8 GB RAM — ~\$6.93/mo) with zero external API keys:

```bash
# 1. Install Docker & Compose plugin on Ubuntu 24.04
curl -fsSL https://get.docker.com | sh

# 2. Clone and set your domain in .env
git clone https://github.com/codeharoon/vectorcraft.git
cd vectorcraft
cp .env.example .env
# Edit .env and set NEXT_PUBLIC_SITE_URL=https://yourdomain.com

# 3. Build & launch Nginx + Next.js Standalone SSR + Python FastAPI
docker compose up -d --build

# 4. Verify SSR HTML & FastAPI health
curl -s http://127.0.0.1/cricut-svg | grep -o "<title>.*</title>"
curl -s http://127.0.0.1/api/health
```

## Local Development

```bash
# Terminal 1 — Python FastAPI backend (port 8000)
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000

# Terminal 2 — Next.js App Router frontend (port 3000, proxies /api -> 8000)
npm install
npm run dev
```

## Automated Tests

```bash
# Backend pytest suite (14 tests)
PYTHONPATH=backend backend/.venv/bin/pytest -v backend/tests/test_api.py

# Next.js TypeScript & static prerender build (all 26 routes)
npm run build
```
