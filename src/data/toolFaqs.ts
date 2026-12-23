import type { SeoFaqItem } from './seoRoutes';

export const TOOL_FAQS: Record<string, SeoFaqItem[]> = {
  'background-remover': [
    {
      q: 'How does the free Background Remover work on logos and graphics?',
      a: 'It samples the exterior canvas color and removes connected outer background pixels with optional soft edge feathering, producing a crisp transparent PNG ready for web, print, or SVG vectorization.',
    },
    {
      q: 'What is the difference between Outer Flood-Fill and Global Color Match?',
      a: 'Outer Flood-Fill removes only the background connected to the outer border while keeping interior white highlights (like eyes, text, or reflections) intact. Global Color Match strips every matching pixel across the entire image, which is helpful for enclosed holes inside letters.',
    },
    {
      q: 'Can I convert the transparent PNG directly into an SVG vector?',
      a: 'Yes. Click "Send to Vectorizer" right after removing the background to open your transparent PNG in the main VectorCraft studio without downloading and re-uploading.',
    },
    {
      q: 'Is there any watermark, resolution cap, or signup required?',
      a: 'No. Background removal and transparent PNG downloads are 100% free with zero watermarks and no account required.',
    },
  ],
  upscaler: [
    {
      q: 'Why should I upscale and denoise a logo before converting it to SVG?',
      a: 'Small 200×200 JPEGs contain blurry block artifacts and anti-aliased fringes that create messy vector paths. Upscaling 2× or 4× with edge-preserving denoising gives the vectorizer clean contours to trace.',
    },
    {
      q: 'When should I pick 2× vs 4× upscaling?',
      a: 'Use 2× for medium images (500–1200 px wide) that just need artifact cleanup and sharpening. Choose 4× for tiny icons, favicons, or screenshots under 400 px wide.',
    },
    {
      q: 'Does the denoiser remove JPEG compression blocks around text?',
      a: 'Yes. Raising the Denoise Strength smooths 8×8 JPEG mosquito noise around letters and icons while keeping edge sharpening active so corners stay crisp.',
    },
    {
      q: 'Can I send the enhanced image straight to the vectorizer?',
      a: 'Yes. Click "Send to Vectorizer" to trace the upscaled PNG immediately into SVG, AutoCAD DXF, EPS, or Vector PDF.',
    },
  ],
  'palette-extractor': [
    {
      q: 'How are the dominant colors extracted from my image?',
      a: 'VectorCraft runs perceptual redmean k-means++ clustering so visually distinct accent colors are preserved rather than drowned out by large neutral backgrounds.',
    },
    {
      q: 'What color formats can I copy or export?',
      a: 'Every extracted swatch displays exact HEX, RGB, and HSL values, plus one-click copy for CSS custom properties (:root variables) and a downloadable SVG swatch strip.',
    },
    {
      q: 'Can I control how many colors are extracted?',
      a: 'Yes. Adjust the Color Count slider to pull anywhere from a minimal 2–4 color brand palette up to 16 detailed illustration shades.',
    },
    {
      q: 'Is the Color Palette Extractor free for commercial design work?',
      a: 'Yes. All palette extraction, CSS variable exports, and SVG swatch downloads are completely free with no login.',
    },
  ],
  'svg-optimizer': [
    {
      q: 'What does the SVG Optimizer remove from my file?',
      a: 'It strips bloated editor metadata (Illustrator, Inkscape, Figma XML tags), XML comments, empty groups, redundant whitespace, and trims excessive floating-point decimal precision.',
    },
    {
      q: 'Will minifying my SVG change how it looks visually?',
      a: 'At the default 2-decimal precision, curves look identical at normal screen and print sizes while often cutting 20%–60% off the file size. You can inspect the live visual diff side by side before downloading.',
    },
    {
      q: 'Can I paste raw SVG code instead of uploading a file?',
      a: 'Yes. Either drag and drop an .svg file or paste raw <svg> markup directly into the editor to optimize and copy the cleaned code.',
    },
    {
      q: 'Why does optimizing SVG files help website SEO?',
      a: 'Smaller inline and asset SVGs reduce page payload and speed up Largest Contentful Paint (LCP), improving Core Web Vitals for search rankings.',
    },
  ],
  'svg-to-png': [
    {
      q: 'What DPI presets are supported for SVG to PNG export?',
      a: 'You can render crisp PNGs at 72 DPI (web), 150 DPI (draft print), 300 DPI (commercial print & DTF), and 600 DPI (ultra-fine signage), or specify custom pixel dimensions.',
    },
    {
      q: 'Can I export with a transparent background or a solid color backdrop?',
      a: 'Yes. Leave transparency enabled for logos, stickers, and overlays, or toggle a custom solid background HEX color for social cards and thumbnails.',
    },
    {
      q: 'Does SVG to PNG work with SVGs exported from Illustrator or Figma?',
      a: 'Yes. Any standard SVG with a viewBox or width/height attributes renders cleanly to high-resolution PNG right in your browser.',
    },
    {
      q: 'Is my SVG uploaded to a third-party service?',
      a: 'No. VectorCraft renders and downloads your high-DPI PNG directly and privately with zero watermarks.',
    },
  ],
  'signature-to-vector': [
    {
      q: 'Can I convert a phone photo of my signature on paper into a transparent PNG or SVG?',
      a: 'Yes. Upload a photo of your handwritten signature on white or lined paper—VectorCraft automatically flattens uneven paper shadows and extracts crisp ink strokes.',
    },
    {
      q: 'Can I draw my signature directly on screen?',
      a: 'Yes. Switch to the Draw Signature pad to sign with your mouse, trackpad, or touch screen, customize ink color and smoothness, and export immediately.',
    },
    {
      q: 'What formats can I export my signature in?',
      a: 'Download a crisp transparent PNG for PDF contracts, Google Docs, and Word documents, or export a scalable vector SVG for rubber stamps and laser engraving.',
    },
    {
      q: 'Is my handwritten signature stored on any server?',
      a: 'No. Signatures are processed transiently for your immediate download and are never saved to a database or shared.',
    },
  ],
  'photo-to-line-art': [
    {
      q: 'What is the difference between Line Art Sketch and Bold Stencil mode?',
      a: 'Line Art Sketch extracts clean fine outlines ideal for coloring book pages, tattoo references, and architectural drawings. Bold Stencil produces high-contrast solid black silhouettes ideal for Cricut vinyl, screen printing, and laser engraving.',
    },
    {
      q: 'Can I adjust line thickness and detail sensitivity?',
      a: 'Yes. Use the Threshold, Edge Sensitivity, and Smoothing controls to dial out noisy background textures while keeping facial features and key contours sharp.',
    },
    {
      q: 'Can I download the line art as an editable SVG vector?',
      a: 'Yes. Export either a transparent PNG or a true vector SVG ready for Adobe Illustrator, Inkscape, Cricut Design Space, or LightBurn.',
    },
    {
      q: 'What photos work best for line art conversion?',
      a: 'Well-lit portraits, pets, vehicles, buildings, and product photos with clear subject contrast produce the cleanest outlines.',
    },
  ],
  'halftone-generator': [
    {
      q: 'What are vector halftone patterns used for?',
      a: 'Vector halftones turn grayscale or color photos into crisp scalable dots, diamonds, or engraving lines for screen printing, DTF transfers, risograph posters, and wood/tumbler laser engraving.',
    },
    {
      q: 'Can I change the dot shape, spacing, and screen angle?',
      a: 'Yes. Customize pattern style (circles, diamonds, or lines), cell size/LPI spacing, contrast, and classic screen angles (0°–45°) with instant live preview.',
    },
    {
      q: 'Why is an SVG halftone better than a raster halftone PNG?',
      a: 'Because every dot is a sharp mathematical vector shape, you can scale your design up to poster or hoodie size without fuzzy jagged edges.',
    },
    {
      q: 'Does the Halftone Generator work for LightBurn laser engraving?',
      a: 'Yes. Export the vector SVG or high-resolution PNG and import it directly into LightBurn or Glowforge for burn-free shaded engraving.',
    },
  ],
  'favicon-generator': [
    {
      q: 'What files are included inside the downloaded Favicon ZIP pack?',
      a: 'The pack bundles a multi-resolution favicon.ico (16×16, 32×32, 48×48), PNG favicons, Apple Touch Icon (180×180), Android Chrome icons (192×192 and 512×512), a ready-to-use site.webmanifest, and copy-paste HTML <link> tags.',
    },
    {
      q: 'Can I upload an SVG logo or a PNG/JPG icon?',
      a: 'Yes. Both SVG vectors and raster PNG/JPG/WebP images work—uploading a square SVG or high-res PNG gives the sharpest downscaled icons.',
    },
    {
      q: 'Can I add padding, rounded corners, or a background color?',
      a: 'Yes. Adjust icon padding, corner radius, and background fill live so your logo stays legible on light and dark browser tabs and mobile home screens.',
    },
    {
      q: 'How do I install the favicon pack on Next.js, WordPress, or plain HTML?',
      a: 'Unzip the files into your site root or /public folder and paste the generated HTML <link> snippet into your document <head>.',
    },
  ],
  'mockup-generator': [
    {
      q: 'Which merch mockups can I preview my logo on?',
      a: 'Preview any SVG or transparent PNG logo on a crewneck T-shirt, ceramic coffee mug, or letterpress business card with customizable garment/surface colors.',
    },
    {
      q: 'Can I resize and reposition my logo on the mockup?',
      a: 'Yes. Use the scale, horizontal/vertical offset, and surface color controls to dial in chest placement, mug wrap alignment, or centered card layouts.',
    },
    {
      q: 'What format does the mockup export in?',
      a: 'Click Download Mockup PNG to save a high-resolution, watermark-free PNG ready for e-commerce listings, Etsy previews, or client presentations.',
    },
    {
      q: 'Can I vectorize a logo first and then preview it on merch?',
      a: 'Yes. Vectorize your logo in the main studio, export SVG or transparent PNG, and drop it straight into the Merch Mockup Studio.',
    },
  ],
  'svg-editor': [
    {
      q: 'How do I change colors in an existing SVG file online?',
      a: 'Upload or paste any SVG into the SVG Editor—VectorCraft automatically lists every fill and stroke color swatch so you can click any swatch and recolor matching shapes live.',
    },
    {
      q: 'What other edits can I make without opening Adobe Illustrator?',
      a: 'You can flip horizontally/vertically, rotate in 90° steps, add viewBox padding, apply a solid canvas background, toggle wireframe outline view, and export either cleaned SVG or 3× PNG.',
    },
    {
      q: 'Does the SVG Editor work on SVGs traced by VectorCraft?',
      a: 'Yes. It works seamlessly on SVGs generated by VectorCraft as well as icons from Figma, Illustrator, Canva, or open-source icon packs.',
    },
    {
      q: 'Is my edited SVG watermarked or restricted?',
      a: 'Never. Your downloaded SVG and PNG files are 100% free for personal and commercial projects.',
    },
  ],
  'batch-vectorizer': [
    {
      q: 'How many images can I vectorize at once in Batch Vectorizer?',
      a: 'You can queue up to 20 PNG, JPG, WebP, GIF, or BMP images in a single batch and download all converted vectors inside one organized .ZIP archive.',
    },
    {
      q: 'Which vector output formats are supported for bulk conversion?',
      a: 'Choose SVG, AutoCAD DXF, PostScript EPS (EPSF-3.0), or native Vector PDF for the entire batch.',
    },
    {
      q: 'Are the same palette and background settings applied to every image?',
      a: 'Yes. Configure Color Count, Remove Background, Speckle Filter, and Draw Style once and VectorCraft applies consistent vectorization across your entire asset pack.',
    },
    {
      q: 'Is bulk image-to-vector conversion really free?',
      a: 'Yes. Batch conversion and .ZIP export are completely free with zero signup and zero watermarks.',
    },
  ],
};

export const TOOLS_HUB_FAQS: SeoFaqItem[] = [
  {
    q: 'Are all 24 VectorCraft converters and utilities completely free?',
    a: 'Yes. Every raster-to-vector converter, pre-processing cleanup tool, SVG editor, maker utility, and batch ZIP exporter on VectorCraft is 100% free with no account required and no watermarks.',
  },
  {
    q: 'Which tool should I use before vectorizing a messy or blurry logo?',
    a: 'Start with the Background Remover to isolate your subject on a transparent canvas or the Logo Upscaler & Denoiser to remove JPEG artifacts, then click "Send to Vectorizer" to trace it directly.',
  },
  {
    q: 'Which vector formats can VectorCraft export?',
    a: 'VectorCraft exports true resolution-independent SVG, AutoCAD R2000 DXF, Encapsulated PostScript (EPSF-3.0), native Vector PDF 1.4, plus high-DPI transparent PNGs.',
  },
  {
    q: 'Are these tools compatible with Cricut Design Space, LightBurn, and Adobe Illustrator?',
    a: 'Yes. Export layered SVG files for Cricut and Silhouette, hairline DXF cut paths for LightBurn/Glowforge/CNC, and EPS or Vector PDF files for Illustrator and commercial print shops.',
  },
  {
    q: 'Can I use files created with VectorCraft for commercial projects?',
    a: 'Yes. You retain full rights to every vector, PNG, icon pack, and mockup you generate with VectorCraft for personal or commercial use.',
  },
];

export const BLOG_FAQS: SeoFaqItem[] = [
  {
    q: 'Are all the workflows in the VectorCraft Blog free to follow?',
    a: 'Yes. Every tutorial links directly to VectorCraft’s 100% free browser and FastAPI tools—no paid subscriptions, no API keys, and no watermarks.',
  },
  {
    q: 'Which file format guide should I read first for print vs laser cutting?',
    a: 'Read our SVG vs EPS vs DXF vs Vector PDF guide to pick the right export format, then follow our dedicated Cricut SVG or LightBurn DXF checklists for machine-ready cut settings.',
  },
  {
    q: 'How do I get the sharpest SVG from a small JPEG logo?',
    a: 'Run your JPEG through the Logo Upscaler & Denoiser at 2× or 4× first, remove the exterior background in Outer Mask mode, and lock the Palette tab to your exact brand colors.',
  },
  {
    q: 'Can I use VectorCraft outputs in Figma, Canva, Illustrator, and Cricut?',
    a: 'Yes. VectorCraft exports standards-compliant SVG, EPSF-3.0, Vector PDF 1.4, and AutoCAD R2000 DXF files that open cleanly across all major design and cutting software.',
  },
];
