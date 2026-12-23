import React, { useEffect, useRef, useState } from 'react';
import { Coffee, CreditCard, Download, Shirt, Upload } from 'lucide-react';
import { triggerDownload } from '../../engine';
import { useTransfer } from '../../context/TransferContext';
import { usePageSeo } from '../../hooks/usePageSeo';
import { DEMO_IMAGES } from '../../components/VectorizerStudio';

type MerchProduct = 'tshirt' | 'mug' | 'card';

const PRODUCT_COLORS = [
  { label: 'Bone White', hex: '#f4f0e6', ink: '#171614' },
  { label: 'Studio Charcoal', hex: '#1e1f22', ink: '#f4f2ec' },
  { label: 'Midnight Navy', hex: '#1a273b', ink: '#f4f2ec' },
  { label: 'Forest Pine', hex: '#224239', ink: '#f4f2ec' },
  { label: 'Terracotta', hex: '#b8492e', ink: '#ffffff' },
];

function drawTshirtMockup(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  color: string,
  logo: HTMLImageElement | null,
  logoScale: number,
  offsetY: number,
  opacity: number
) {
  // Studio backdrop
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#ebe7de');
  bg.addColorStop(1, '#ded9ce');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Soft floor shadow
  ctx.save();
  ctx.fillStyle = 'rgba(23, 22, 20, 0.14)';
  ctx.filter = 'blur(22px)';
  ctx.beginPath();
  ctx.ellipse(w / 2, h * 0.88, 250, 32, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Crewneck T-Shirt silhouette path
  const shirtPath = new Path2D();
  shirtPath.moveTo(355, 118);
  shirtPath.quadraticCurveTo(500, 168, 645, 118); // neckline
  shirtPath.lineTo(758, 166); // right shoulder
  shirtPath.lineTo(868, 305); // right sleeve outer
  shirtPath.lineTo(772, 376); // right sleeve cuff
  shirtPath.lineTo(712, 310); // right underarm
  shirtPath.lineTo(722, 696); // right torso
  shirtPath.quadraticCurveTo(500, 712, 278, 696); // bottom hem
  shirtPath.lineTo(288, 310); // left underarm
  shirtPath.lineTo(228, 376); // left sleeve cuff
  shirtPath.lineTo(132, 305); // left sleeve outer
  shirtPath.lineTo(242, 166); // left shoulder
  shirtPath.closePath();

  ctx.save();
  ctx.shadowColor = 'rgba(20, 18, 16, 0.22)';
  ctx.shadowBlur = 32;
  ctx.shadowOffsetY = 14;
  ctx.fillStyle = color;
  ctx.fill(shirtPath);
  ctx.restore();

  // Subtle fabric lighting & folds inside shirt silhouette
  ctx.save();
  ctx.clip(shirtPath);

  const shade = ctx.createLinearGradient(220, 120, 780, 700);
  shade.addColorStop(0, 'rgba(255,255,255,0.14)');
  shade.addColorStop(0.48, 'rgba(255,255,255,0.02)');
  shade.addColorStop(1, 'rgba(0,0,0,0.18)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, w, h);

  // Subtle vertical drape highlights
  const foldL = ctx.createLinearGradient(280, 0, 380, 0);
  foldL.addColorStop(0, 'rgba(0,0,0,0.10)');
  foldL.addColorStop(0.5, 'rgba(255,255,255,0.04)');
  foldL.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = foldL;
  ctx.fillRect(280, 260, 100, 450);

  const foldR = ctx.createLinearGradient(620, 0, 725, 0);
  foldR.addColorStop(0, 'rgba(0,0,0,0)');
  foldR.addColorStop(0.5, 'rgba(255,255,255,0.03)');
  foldR.addColorStop(1, 'rgba(0,0,0,0.12)');
  ctx.fillStyle = foldR;
  ctx.fillRect(620, 260, 110, 450);

  // Collar ribbing
  ctx.strokeStyle = 'rgba(0,0,0,0.18)';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.moveTo(350, 118);
  ctx.quadraticCurveTo(500, 184, 650, 118);
  ctx.stroke();

  // Print logo onto chest
  if (logo) {
    const maxDim = 250 * (logoScale / 100);
    const ratio = logo.naturalWidth / Math.max(1, logo.naturalHeight);
    const drawW = ratio >= 1 ? maxDim : maxDim * ratio;
    const drawH = ratio >= 1 ? maxDim / ratio : maxDim;
    const cx = w / 2;
    const cy = 350 + offsetY;
    ctx.globalAlpha = opacity / 100;
    ctx.drawImage(logo, cx - drawW / 2, cy - drawH / 2, drawW, drawH);
    ctx.globalAlpha = 1;
  }

  ctx.restore();
}

function drawMugMockup(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  color: string,
  logo: HTMLImageElement | null,
  logoScale: number,
  offsetY: number,
  opacity: number
) {
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#eeeae1');
  bg.addColorStop(0.68, '#e3dfd5');
  bg.addColorStop(0.681, '#d7d2c6');
  bg.addColorStop(1, '#cdc7b9');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Tabletop shadow
  ctx.save();
  ctx.fillStyle = 'rgba(23,22,20,0.22)';
  ctx.filter = 'blur(18px)';
  ctx.beginPath();
  ctx.ellipse(475, 625, 195, 34, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Mug handle (right side)
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 34;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(645, 290);
  ctx.bezierCurveTo(790, 278, 792, 515, 645, 510);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,0.14)';
  ctx.lineWidth = 34;
  ctx.beginPath();
  ctx.moveTo(645, 290);
  ctx.bezierCurveTo(790, 278, 792, 515, 645, 510);
  ctx.stroke();
  ctx.restore();

  // Ceramic body
  const body = new Path2D();
  body.moveTo(295, 215);
  body.lineTo(655, 215);
  body.lineTo(642, 585);
  body.quadraticCurveTo(475, 628, 308, 585);
  body.closePath();

  ctx.save();
  ctx.fillStyle = color;
  ctx.fill(body);
  ctx.clip(body);

  // Cylindrical specular lighting
  const cyl = ctx.createLinearGradient(295, 0, 655, 0);
  cyl.addColorStop(0, 'rgba(0,0,0,0.20)');
  cyl.addColorStop(0.18, 'rgba(255,255,255,0.22)');
  cyl.addColorStop(0.32, 'rgba(255,255,255,0.06)');
  cyl.addColorStop(0.75, 'rgba(0,0,0,0.06)');
  cyl.addColorStop(1, 'rgba(0,0,0,0.26)');
  ctx.fillStyle = cyl;
  ctx.fillRect(280, 200, 390, 450);

  if (logo) {
    const maxDim = 215 * (logoScale / 100);
    const ratio = logo.naturalWidth / Math.max(1, logo.naturalHeight);
    const drawW = ratio >= 1 ? maxDim : maxDim * ratio;
    const drawH = ratio >= 1 ? maxDim / ratio : maxDim;
    ctx.globalAlpha = opacity / 100;
    ctx.drawImage(logo, 475 - drawW / 2, 405 + offsetY - drawH / 2, drawW, drawH);
    ctx.globalAlpha = 1;
  }

  ctx.restore();

  // Rim ellipse
  ctx.save();
  ctx.fillStyle = '#ddd8cd';
  ctx.beginPath();
  ctx.ellipse(475, 215, 180, 22, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3d352e';
  ctx.beginPath();
  ctx.ellipse(475, 218, 162, 15, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawBusinessCardMockup(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  color: string,
  inkColor: string,
  logo: HTMLImageElement | null,
  logoScale: number,
  offsetY: number,
  opacity: number,
  brandTitle: string,
  brandTagline: string
) {
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#eae6dc');
  bg.addColorStop(1, '#d7d1c4');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Back stacked card
  ctx.save();
  ctx.translate(w / 2 - 40, h / 2 - 22);
  ctx.rotate(-0.07);
  ctx.shadowColor = 'rgba(20,18,16,0.16)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 12;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.roundRect(-270, -155, 540, 310, 10);
  ctx.fill();
  ctx.restore();

  // Front hero card
  ctx.save();
  ctx.translate(w / 2 + 24, h / 2 + 18);
  ctx.rotate(0.03);
  ctx.shadowColor = 'rgba(20,18,16,0.24)';
  ctx.shadowBlur = 34;
  ctx.shadowOffsetY = 18;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(-280, -162, 560, 324, 12);
  ctx.fill();
  ctx.shadowColor = 'transparent';

  // Crisp subtle paper border
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  if (logo) {
    const maxDim = 136 * (logoScale / 100);
    const ratio = logo.naturalWidth / Math.max(1, logo.naturalHeight);
    const drawW = ratio >= 1 ? maxDim : maxDim * ratio;
    const drawH = ratio >= 1 ? maxDim / ratio : maxDim;
    ctx.globalAlpha = opacity / 100;
    ctx.drawImage(logo, -drawW / 2, -74 + offsetY * 0.5 - drawH / 2, drawW, drawH);
    ctx.globalAlpha = 1;
  }

  ctx.fillStyle = inkColor;
  ctx.textAlign = 'center';
  ctx.font = '700 26px "Instrument Sans", sans-serif';
  ctx.fillText(brandTitle || 'VECTORCRAFT STUDIO', 0, 62);
  ctx.globalAlpha = 0.72;
  ctx.font = '500 14px "JetBrains Mono", monospace';
  ctx.fillText(brandTagline || 'hello@vectorcraft.app · vectorcraft.app', 0, 92);
  ctx.restore();
}

export const MockupGeneratorPage: React.FC = () => {
  const fileRef = useRef<HTMLInputElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { pendingMockup, consumeMockupLogo } = useTransfer();

  usePageSeo({
    title: 'Logo Merch Mockup Studio — T-Shirt, Mug & Business Card Preview | VectorCraft',
    description:
      'Preview your vectorized SVG or PNG logo on a crewneck t-shirt, ceramic coffee mug, or letterpress business card and download high-resolution PNG mockups.',
    path: '/tools/mockup-generator',
  });

  const [product, setProduct] = useState<MerchProduct>('tshirt');
  const [colorIdx, setColorIdx] = useState(0);
  const [logoUrl, setLogoUrl] = useState('/demos/wolf-mascot.jpg');
  const [logoName, setLogoName] = useState('wolf-mascot.jpg');
  const [logoEl, setLogoEl] = useState<HTMLImageElement | null>(null);

  const [logoScale, setLogoScale] = useState(92);
  const [offsetY, setOffsetY] = useState(0);
  const [opacity, setOpacity] = useState(96);
  const [brandTitle, setBrandTitle] = useState('VECTORCRAFT');
  const [brandTagline, setBrandTagline] = useState('brand@vectorcraft.app · studio');

  // Consume transferred vectorized logo if arriving from ExportModal
  useEffect(() => {
    const incoming = pendingMockup ? consumeMockupLogo() : null;
    if (incoming) {
      setLogoUrl(incoming.srcUrl);
      setLogoName(incoming.filename);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const img = new Image();
    img.onload = () => setLogoEl(img);
    img.src = logoUrl;
  }, [logoUrl]);

  // Re-render canvas whenever mockup controls change
  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    const swatch = PRODUCT_COLORS[colorIdx];

    ctx.clearRect(0, 0, cv.width, cv.height);
    if (product === 'tshirt') {
      drawTshirtMockup(ctx, cv.width, cv.height, swatch.hex, logoEl, logoScale, offsetY, opacity);
    } else if (product === 'mug') {
      drawMugMockup(ctx, cv.width, cv.height, swatch.hex, logoEl, logoScale, offsetY, opacity);
    } else {
      drawBusinessCardMockup(
        ctx,
        cv.width,
        cv.height,
        swatch.hex,
        swatch.ink,
        logoEl,
        logoScale,
        offsetY,
        opacity,
        brandTitle,
        brandTagline
      );
    }
  }, [product, colorIdx, logoEl, logoScale, offsetY, opacity, brandTitle, brandTagline]);

  const handleDownload = () => {
    const cv = canvasRef.current;
    if (!cv) return;
    cv.toBlob((b) => {
      if (!b) return;
      const stem = logoName.replace(/\.[^.]+$/, '') || 'logo';
      triggerDownload(b, `${stem}-${product}-mockup.png`);
    }, 'image/png');
  };

  return (
    <main className="tool-page">
      <input
        ref={fileRef}
        type="file"
        accept=".svg,image/svg+xml,image/png,image/jpeg,image/webp"
        style={{ display: 'none' }}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) {
            setLogoName(f.name);
            setLogoUrl(URL.createObjectURL(f));
          }
          e.target.value = '';
        }}
      />

      <header className="tool-hero">
        <div>
          <span className="eyebrow">Maker &amp; Print Studio</span>
          <h1>Logo Merch Mockup Studio</h1>
          <p className="tool-lead">
            Preview your vectorized SVG or transparent PNG logo on a crewneck t-shirt, ceramic coffee mug, or letterpress business card and export a crisp PNG.
          </p>
        </div>
        <div className="tool-hero-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => fileRef.current?.click()}
          >
            <Upload size={15} />
            Upload SVG / PNG
          </button>
          <button
            type="button"
            id="mockup-download-btn"
            className="btn btn-primary"
            onClick={handleDownload}
          >
            <Download size={15} />
            Download Mockup PNG
          </button>
        </div>
      </header>

      <div className="tool-workspace">
        <section className="tool-preview-card">
          <div className="tool-preview-header">
            <div className="segmented">
              <button
                type="button"
                id="mockup-prod-tshirt"
                className={`seg-btn ${product === 'tshirt' ? 'active' : ''}`}
                onClick={() => setProduct('tshirt')}
              >
                <Shirt size={14} />
                T-Shirt
              </button>
              <button
                type="button"
                id="mockup-prod-mug"
                className={`seg-btn ${product === 'mug' ? 'active' : ''}`}
                onClick={() => setProduct('mug')}
              >
                <Coffee size={14} />
                Coffee Mug
              </button>
              <button
                type="button"
                id="mockup-prod-card"
                className={`seg-btn ${product === 'card' ? 'active' : ''}`}
                onClick={() => setProduct('card')}
              >
                <CreditCard size={14} />
                Business Card
              </button>
            </div>

            <div className="demo-strip">
              {DEMO_IMAGES.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  className={`demo-btn ${logoName === d.file ? 'active' : ''}`}
                  onClick={() => {
                    setLogoUrl(d.url);
                    setLogoName(d.file);
                  }}
                >
                  <img src={d.url} alt="" className="demo-thumb" />
                  {d.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mockup-canvas-wrap">
            <canvas
              ref={canvasRef}
              id="mockup-canvas"
              width={1000}
              height={760}
              className="mockup-canvas"
            />
          </div>
        </section>

        <aside className="tool-controls-card">
          <div className="control-section">
            <h2 className="section-title">Product Color</h2>
            <div className="ink-swatch-row">
              {PRODUCT_COLORS.map((c, idx) => (
                <button
                  key={c.label}
                  type="button"
                  title={c.label}
                  className={`ink-dot ${colorIdx === idx ? 'active' : ''}`}
                  style={{ backgroundColor: c.hex }}
                  onClick={() => setColorIdx(idx)}
                />
              ))}
            </div>
          </div>

          <div className="control-section">
            <div className="slider-field">
              <div className="slider-top">
                <span className="slider-label">Logo Scale</span>
                <span className="slider-value">{logoScale}%</span>
              </div>
              <input
                type="range"
                min={35}
                max={150}
                value={logoScale}
                className="studio-range"
                onChange={(e) => setLogoScale(Number(e.target.value))}
              />
            </div>

            <div className="slider-field">
              <div className="slider-top">
                <span className="slider-label">Vertical Placement</span>
                <span className="slider-value">{offsetY} px</span>
              </div>
              <input
                type="range"
                min={-80}
                max={80}
                value={offsetY}
                className="studio-range"
                onChange={(e) => setOffsetY(Number(e.target.value))}
              />
            </div>

            <div className="slider-field">
              <div className="slider-top">
                <span className="slider-label">Print Opacity</span>
                <span className="slider-value">{opacity}%</span>
              </div>
              <input
                type="range"
                min={50}
                max={100}
                value={opacity}
                className="studio-range"
                onChange={(e) => setOpacity(Number(e.target.value))}
              />
            </div>
          </div>

          {product === 'card' && (
            <div className="control-section">
              <h2 className="section-title">Card Copy</h2>
              <input
                type="text"
                value={brandTitle}
                onChange={(e) => setBrandTitle(e.target.value)}
                placeholder="Brand Name"
                className="studio-text-input"
              />
              <input
                type="text"
                value={brandTagline}
                onChange={(e) => setBrandTagline(e.target.value)}
                placeholder="Email / Website"
                className="studio-text-input"
              />
            </div>
          )}

          <div className="tool-actions-stack">
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleDownload}
            >
              <Download size={15} />
              Export 1000×760 Mockup PNG
            </button>
          </div>
        </aside>
      </div>
    </main>
  );
};
