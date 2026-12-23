import Link from 'next/link';
import { PenTool } from 'lucide-react';

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="site-footer-inner">
        <div className="footer-top-grid">
          <div className="footer-brand-col">
            <Link href="/" className="brand-mark">
              <div className="brand-icon" aria-hidden="true">
                <PenTool size={15} />
              </div>
              <span className="brand-title">VectorCraft</span>
            </Link>
            <p className="footer-tagline">
              Free, watermark-free image-to-vector studio and maker toolkit powered by shared-boundary cubic Bezier tracing.
            </p>
            <span className="footer-pill">100% Free · Zero Signup · Privacy-First</span>
          </div>

          <div className="footer-link-col">
            <h4>Converters</h4>
            <ul>
              <li><Link href="/png-to-svg">PNG to SVG</Link></li>
              <li><Link href="/jpg-to-svg">JPG to SVG</Link></li>
              <li><Link href="/webp-to-svg">WebP to SVG</Link></li>
              <li><Link href="/jpg-to-eps">JPG to EPS</Link></li>
              <li><Link href="/png-to-pdf">PNG to Vector PDF</Link></li>
              <li><Link href="/png-to-dxf">PNG to DXF</Link></li>
            </ul>
          </div>

          <div className="footer-link-col">
            <h4>Maker &amp; Print</h4>
            <ul>
              <li><Link href="/cricut-svg">Cricut SVG Maker</Link></li>
              <li><Link href="/laser-dxf">Laser &amp; LightBurn DXF</Link></li>
              <li><Link href="/logo-to-vector">Logo to Vector</Link></li>
              <li><Link href="/tools/halftone-generator">Halftone Generator</Link></li>
              <li><Link href="/tools/photo-to-line-art">Photo to Line Art</Link></li>
              <li><Link href="/tools/mockup-generator">Logo Merch Mockups</Link></li>
            </ul>
          </div>

          <div className="footer-link-col">
            <h4>Cleanup &amp; Utilities</h4>
            <ul>
              <li><Link href="/tools/background-remover">Background Remover</Link></li>
              <li><Link href="/tools/upscaler">Logo Upscaler &amp; Denoiser</Link></li>
              <li><Link href="/tools/palette-extractor">Color Palette Extractor</Link></li>
              <li><Link href="/tools/svg-editor">SVG Editor &amp; Recolor</Link></li>
              <li><Link href="/tools/svg-optimizer">SVG Optimizer</Link></li>
              <li><Link href="/tools/batch-vectorizer">Batch Vectorizer (.ZIP)</Link></li>
            </ul>
          </div>

          <div className="footer-link-col">
            <h4>More &amp; Resources</h4>
            <ul>
              <li><Link href="/tools/signature-to-vector">Signature to Vector</Link></li>
              <li><Link href="/tools/svg-to-png">SVG to PNG (DPI)</Link></li>
              <li><Link href="/tools/favicon-generator">Favicon &amp; App Icon Pack</Link></li>
              <li><Link href="/blog">Blog &amp; Guides</Link></li>
              <li><Link href="/tools">All 24 Free Tools</Link></li>
              <li><a href="/sitemap.xml">Sitemap</a></li>
            </ul>
          </div>
        </div>

        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} VectorCraft. All tools free for personal &amp; commercial projects.</span>
          <div className="footer-bottom-links">
            <Link href="/blog">Blog</Link>
            <Link href="/tools">Tools Directory</Link>
            <a href="/sitemap.xml">XML Sitemap</a>
            <a href="/llms.txt">llms.txt</a>
          </div>
        </div>
      </div>
    </footer>
  );
}
