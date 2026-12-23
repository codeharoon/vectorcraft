import type { VectorizeOptions } from '../engine';

export interface SeoFaqItem {
  q: string;
  a: string;
}

export interface ConverterSeoRoute {
  slug: string; // e.g. 'png-to-svg'
  path: string; // '/png-to-svg'
  shortTitle: string;
  inputLabel: string;
  outputLabel: string;
  category: 'format' | 'maker' | 'design';
  titleTag: string;
  metaDescription: string;
  h1: string;
  subtitle: string;
  defaultDemoId: 'wolf' | 'badge' | 'rocket';
  defaultExportFormat: 'svg' | 'dxf' | 'pdf' | 'eps' | 'png';
  presetOptions: Partial<VectorizeOptions>;
  highlights: Array<{ title: string; body: string }>;
  workflowSteps: Array<{ step: string; title: string; detail: string }>;
  faqs: SeoFaqItem[];
  relatedSlugs: string[];
}

export const CONVERTER_SEO_ROUTES: ConverterSeoRoute[] = [
  {
    slug: 'png-to-svg',
    path: '/png-to-svg',
    shortTitle: 'PNG to SVG',
    inputLabel: 'PNG',
    outputLabel: 'SVG',
    category: 'format',
    titleTag: 'PNG to SVG Converter — Clean Shared-Boundary Vectors | VectorCraft',
    metaDescription:
      'Convert transparent PNG logos, icons, and illustrations into crisp, editable multi-color SVG vectors with smooth cubic Beziers and zero seam gaps.',
    h1: 'PNG to SVG Converter',
    subtitle:
      'Turn transparent or flat-color PNG images into resolution-independent SVG paths with clean corners, shared boundaries, and live palette editing.',
    defaultDemoId: 'wolf',
    defaultExportFormat: 'svg',
    presetOptions: {
      autoColors: true,
      smoothing: 48,
      cornerSharpness: 60,
      pathPrecision: 70,
      speckleFilter: 6,
      preset: 'standard',
    },
    highlights: [
      {
        title: 'Full Alpha Transparency Preserved',
        body: 'Transparent PNG backgrounds stay completely transparent without white halos or unwanted bounding boxes.',
      },
      {
        title: 'Shared-Boundary Vector Graph',
        body: 'Neighboring color shapes share the exact same curve coordinates, preventing hairline white cracks at high zoom.',
      },
      {
        title: 'Fewer, Cleaner Anchor Points',
        body: 'Philip Schneider cubic Bezier fitting replaces jagged pixel staircases with editable smooth curves.',
      },
    ],
    workflowSteps: [
      {
        step: '01',
        title: 'Drop or paste your PNG',
        detail: 'Upload any transparent or solid-background PNG directly into the canvas—or test with the built-in demos.',
      },
      {
        step: '02',
        title: 'Inspect pixels vs. vectors',
        detail: 'Zoom in up to 1200% with the split curtain and toggle Outlines + Nodes to verify corner accuracy.',
      },
      {
        step: '03',
        title: 'Export clean SVG',
        detail: 'Download minified or formatted XML SVG, copy code directly, or switch to Exact Cutout mode.',
      },
    ],
    faqs: [
      {
        q: 'Does converting PNG to SVG keep my transparent background?',
        a: 'Yes. VectorCraft reads the full 32-bit RGBA alpha channel so transparent areas remain transparent in the resulting SVG.',
      },
      {
        q: 'Is the PNG embedded inside the SVG or truly vectorized?',
        a: 'Every output file contains real geometric <path> elements built from straight lines and cubic Bezier curves—never an embedded raster bitmap.',
      },
      {
        q: 'What if my PNG is blurry or low resolution?',
        a: 'Run it through our Image Upscaler & Denoiser first, then click "Send to Vectorizer" for much cleaner vector curves.',
      },
    ],
    relatedSlugs: ['jpg-to-svg', 'webp-to-svg', 'logo-to-vector', 'cricut-svg'],
  },
  {
    slug: 'jpg-to-svg',
    path: '/jpg-to-svg',
    shortTitle: 'JPG to SVG',
    inputLabel: 'JPG',
    outputLabel: 'SVG',
    category: 'format',
    titleTag: 'JPG to SVG Converter — Clean JPEG Artifact Tracing | VectorCraft',
    metaDescription:
      'Convert JPG and JPEG logos, badges, and illustrations into crisp SVG vectors. Built-in JPEG speckle cleanup and outer-mask background removal.',
    h1: 'JPG to SVG Converter',
    subtitle:
      'Automatically suppress JPEG compression artifacts and trace flat shapes, logos, and emblems into scalable SVG paths.',
    defaultDemoId: 'badge',
    defaultExportFormat: 'svg',
    presetOptions: {
      autoColors: true,
      speckleFilter: 12,
      smoothing: 54,
      cornerSharpness: 58,
      pathPrecision: 66,
      preset: 'standard',
    },
    highlights: [
      {
        title: 'Anti-Aliasing Halo Suppression',
        body: 'Automatically cleans 1px muddy fringe rings created by JPEG compression along sharp logo edges.',
      },
      {
        title: 'Speckle Dust Filter Pre-Tuned',
        body: 'Starts with 12 px² connected-component cleanup so stray JPEG mosquito noise never becomes junk paths.',
      },
      {
        title: 'One-Click Outer Background Strip',
        body: 'Because JPEGs have solid backgrounds, flip on Outer Mask Removal to drop the canvas while keeping interior whites.',
      },
    ],
    workflowSteps: [
      {
        step: '01',
        title: 'Upload your JPG / JPEG',
        detail: 'Drop any compressed JPEG logo, scan, or AI-generated illustration onto the stage.',
      },
      {
        step: '02',
        title: 'Clean background & palette',
        detail: 'Enable Outer Mask removal under BG & Style or merge stray shades inside the Palette tab.',
      },
      {
        step: '03',
        title: 'Download scalable SVG',
        detail: 'Export print-ready SVG or native Vector PDF directly from the Python FastAPI engine.',
      },
    ],
    faqs: [
      {
        q: 'How does VectorCraft handle blocky JPEG artifacts?',
        a: 'Our quantization pipeline samples low-gradient interior regions first, suppresses 1px edge halos, and absorbs tiny isolated speckle islands automatically.',
      },
      {
        q: 'Can I remove the white background from a JPG during conversion?',
        a: 'Yes. Toggle Remove Background in Outer Mask (Flood) mode to remove only border-connected background pixels while keeping interior white highlights.',
      },
    ],
    relatedSlugs: ['png-to-svg', 'logo-to-vector', 'png-to-dxf', 'laser-dxf'],
  },
  {
    slug: 'webp-to-svg',
    path: '/webp-to-svg',
    shortTitle: 'WebP to SVG',
    inputLabel: 'WebP',
    outputLabel: 'SVG',
    category: 'format',
    titleTag: 'WebP to SVG Converter — Fast Browser & API Vectorizer | VectorCraft',
    metaDescription:
      'Convert modern WebP graphics, UI icons, and AI-generated illustrations into lightweight editable SVG files with live curve controls.',
    h1: 'WebP to SVG Converter',
    subtitle:
      'Turn WebP icons, stickers, and web graphics into crisp vector artwork ready for Figma, Illustrator, and responsive websites.',
    defaultDemoId: 'rocket',
    defaultExportFormat: 'svg',
    presetOptions: {
      autoColors: true,
      speckleFilter: 8,
      smoothing: 50,
      cornerSharpness: 55,
      pathPrecision: 70,
      preset: 'standard',
    },
    highlights: [
      {
        title: 'Lossless & Lossy WebP Support',
        body: 'Handles both transparent lossless WebP stickers and lossy compressed web images effortlessly.',
      },
      {
        title: 'Color Palette Recoloring',
        body: 'Swap brand colors or merge extra shades directly inside the Palette tab before downloading.',
      },
      {
        title: 'Clean Web-Ready SVG Output',
        body: 'Optimized paths with minimal nodes keep SVG payload sizes compact for fast web delivery.',
      },
    ],
    workflowSteps: [
      {
        step: '01',
        title: 'Drop or paste WebP',
        detail: 'Paste a WebP directly from your clipboard (Ctrl+V) or upload from disk.',
      },
      {
        step: '02',
        title: 'Tune curves & precision',
        detail: 'Dial in Corner Sharpness and Path Precision while comparing side-by-side.',
      },
      {
        step: '03',
        title: 'Copy SVG or download',
        detail: 'Copy clean SVG markup directly into your codebase or export SVG, PDF, or DXF.',
      },
    ],
    faqs: [
      {
        q: 'Does WebP to SVG support transparent WebP images?',
        a: 'Yes, transparent alpha channels in WebP files are fully preserved during quantization and tracing.',
      },
      {
        q: 'Can I shrink the SVG further after exporting?',
        a: 'You can lower Path Precision right in the studio or pass any SVG through our SVG Optimizer tool.',
      },
    ],
    relatedSlugs: ['png-to-svg', 'jpg-to-svg', 'logo-to-vector', 'cricut-svg'],
  },
  {
    slug: 'png-to-dxf',
    path: '/png-to-dxf',
    shortTitle: 'PNG to DXF',
    inputLabel: 'PNG',
    outputLabel: 'DXF',
    category: 'maker',
    titleTag: 'PNG to DXF Converter — CAD, CNC & Laser Cut Files | VectorCraft',
    metaDescription:
      'Convert PNG images and logos into clean AutoCAD R2000 DXF files with color-separated layers and closed LWPOLYLINE contours for CNC and laser cutting.',
    h1: 'PNG to DXF Converter',
    subtitle:
      'Pre-configured in Cutting Strokes mode to convert raster logos and line art into closed AutoCAD R2000 DXF polylines grouped by color layer.',
    defaultDemoId: 'badge',
    defaultExportFormat: 'dxf',
    presetOptions: {
      autoColors: true,
      removeBackground: true,
      bgMode: 'flood',
      cornerSharpness: 70,
      smoothing: 45,
      pathPrecision: 72,
      speckleFilter: 10,
      preset: 'cutting',
    },
    highlights: [
      {
        title: 'AutoCAD R2000 LWPOLYLINE Export',
        body: 'Exports closed LWPOLYLINE entities with CAD-standard Y-up coordinates for broad machine software compatibility.',
      },
      {
        title: 'Color-Separated DXF Layers',
        body: 'Each palette color exports to its own named DXF layer so you can assign separate cut/engrave speeds.',
      },
      {
        title: 'Outer Background Auto-Stripped',
        body: 'Starts with Outer Mask removal enabled so you do not get an unwanted square frame around your design.',
      },
    ],
    workflowSteps: [
      {
        step: '01',
        title: 'Load PNG artwork or logo',
        detail: 'Drop your PNG or sketch; Cutting Strokes preview immediately displays thin machine paths.',
      },
      {
        step: '02',
        title: 'Reduce colors or sharpen corners',
        detail: 'Set exact color layers in Geometry or hide unnecessary layers inside the Palette tab.',
      },
      {
        step: '03',
        title: 'Export .DXF file',
        detail: 'Click Export to download a standards-compliant .dxf file ready for Fusion 360, AutoCAD, or LightBurn.',
      },
    ],
    faqs: [
      {
        q: 'Which CAD and CAM tools open VectorCraft DXF files?',
        a: 'Our AutoCAD R2000 (AC1015) DXF uses closed LWPOLYLINE entities that open cleanly in LightBurn, Fusion 360, AutoCAD, VCarve, Rhino, and Inkscape.',
      },
      {
        q: 'Why are curves exported as adaptive polylines in DXF?',
        a: 'Many laser cutters and CNC controllers misread complex SPLINE entities. Adaptive LWPOLYLINE sampling guarantees smooth arcs with zero import surprises.',
      },
    ],
    relatedSlugs: ['laser-dxf', 'cricut-svg', 'png-to-svg', 'logo-to-vector'],
  },
  {
    slug: 'cricut-svg',
    path: '/cricut-svg',
    shortTitle: 'Cricut SVG Maker',
    inputLabel: 'PNG / JPG',
    outputLabel: 'Layered SVG',
    category: 'maker',
    titleTag: 'Convert Image to SVG for Cricut — Layered Cut Files | VectorCraft',
    metaDescription:
      'Turn PNG and JPG artwork into clean, non-overlapping layered SVG cut files for Cricut Design Space, Silhouette Studio, vinyl, and HTV.',
    h1: 'Convert Image to SVG for Cricut',
    subtitle:
      'Pre-tuned with Exact No-Overlap layers, outer background removal, and clean weeding corners ready to upload straight into Cricut Design Space.',
    defaultDemoId: 'rocket',
    defaultExportFormat: 'svg',
    presetOptions: {
      autoColors: false,
      colorCount: 6,
      removeBackground: true,
      bgMode: 'flood',
      speckleFilter: 14,
      cornerSharpness: 68,
      smoothing: 55,
      pathPrecision: 62,
      antiGapStroke: 0,
      preset: 'exact',
    },
    highlights: [
      {
        title: 'Clean Color-Grouped Cut Layers',
        body: 'Each color exports as a single clean path layer—easy to weld, attach, and cut by vinyl sheet color.',
      },
      {
        title: 'Weeding-Friendly Speckle Filter',
        body: 'Automatically removes tiny sub-14px fragments that tear during vinyl weeding and heat-transfer pressing.',
      },
      {
        title: 'Merge Colors Before Cutting',
        body: 'Use the Palette tab to combine similar shades so your design uses fewer vinyl sheets.',
      },
    ],
    workflowSteps: [
      {
        step: '01',
        title: 'Upload sticker or graphic',
        detail: 'Background removal is pre-enabled in Outer Mask mode to isolate your decal automatically.',
      },
      {
        step: '02',
        title: 'Simplify layers for vinyl',
        detail: 'Adjust Palette Colors (4–6 colors works best for HTV) and inspect Outlines to verify clean cut lines.',
      },
      {
        step: '03',
        title: 'Download & upload to Design Space',
        detail: 'Export Exact Cutout SVG and import directly into Cricut Design Space or Silhouette Studio.',
      },
    ],
    faqs: [
      {
        q: 'Will my Cricut SVG have separate layers for each vinyl color?',
        a: 'Yes. Every color in the Palette tab exports as its own distinct <path> element, making multi-color vinyl cutting effortless.',
      },
      {
        q: 'How do I remove tiny pieces that are hard to weed?',
        a: 'Increase the Speckle Cleanup slider in the Geometry tab (14–32 px²) to absorb tiny dots into surrounding shapes.',
      },
    ],
    relatedSlugs: ['png-to-svg', 'laser-dxf', 'png-to-dxf', 'logo-to-vector'],
  },
  {
    slug: 'laser-dxf',
    path: '/laser-dxf',
    shortTitle: 'Laser & LightBurn DXF',
    inputLabel: 'Image',
    outputLabel: 'DXF / SVG',
    category: 'maker',
    titleTag: 'Image to DXF for Laser Cutter & LightBurn | VectorCraft',
    metaDescription:
      'Prepare logos, stamps, and illustrations for LightBurn, Glowforge, xTool, and CNC routers with hairline cutting strokes and clean DXF/SVG export.',
    h1: 'Laser Engraving & LightBurn DXF Prep',
    subtitle:
      'Convert raster graphics into crisp hairline cutting strokes and color-coded DXF layers ready for LightBurn, Glowforge, xTool, and CNC routers.',
    defaultDemoId: 'wolf',
    defaultExportFormat: 'dxf',
    presetOptions: {
      autoColors: false,
      colorCount: 4,
      removeBackground: true,
      bgMode: 'flood',
      speckleFilter: 12,
      cornerSharpness: 74,
      smoothing: 44,
      pathPrecision: 74,
      preset: 'cutting',
    },
    highlights: [
      {
        title: 'Thin Hairline Stroke Preset',
        body: 'Draws every vector boundary as a clean thin stroke with no fill so laser software recognizes cut & score lines instantly.',
      },
      {
        title: 'Crisp Corners for Wood & Acrylic',
        body: 'Elevated corner sharpness preserves tight geometric angles without rounding off sharp corners.',
      },
      {
        title: 'DXF & SVG Dual Export',
        body: 'Download AutoCAD R2000 DXF for LightBurn/CNC or Cutting Strokes SVG for Glowforge and xTool Creative Space.',
      },
    ],
    workflowSteps: [
      {
        step: '01',
        title: 'Drop your emblem or stencil',
        detail: 'VectorCraft isolates the subject and displays clean hairline cut paths immediately.',
      },
      {
        step: '02',
        title: 'Assign layers by color',
        detail: 'Keep 2–4 colors to separate cut, score, and engrave passes inside LightBurn.',
      },
      {
        step: '03',
        title: 'Download DXF or Cut SVG',
        detail: 'Export .DXF or Cutting Strokes .SVG directly from the Export modal.',
      },
    ],
    faqs: [
      {
        q: 'Should I use DXF or SVG for LightBurn?',
        a: 'Both work seamlessly in LightBurn. Choose DXF for CAD/CNC pipelines or Cutting Strokes SVG for exact cubic Bezier preservation.',
      },
      {
        q: 'Can I turn a low-color logo into a single-color engraving mask?',
        a: 'Yes—set Palette Colors to 2 in Geometry (or merge colors in Palette) and enable Remove Background.',
      },
    ],
    relatedSlugs: ['png-to-dxf', 'cricut-svg', 'logo-to-vector', 'jpg-to-svg'],
  },
  {
    slug: 'logo-to-vector',
    path: '/logo-to-vector',
    shortTitle: 'Logo to Vector',
    inputLabel: 'Logo PNG/JPG',
    outputLabel: 'SVG / PDF',
    category: 'design',
    titleTag: 'Logo to Vector Converter — Rebuild Pixelated Brand Files | VectorCraft',
    metaDescription:
      'Rebuild pixelated logos, email-sized brand marks, and old scans into print-ready SVG and Vector PDF master files with exact brand hex recoloring.',
    h1: 'Logo to Vector Converter',
    subtitle:
      'Rebuild low-resolution brand logos into razor-sharp, print-ready SVG and Vector PDF master files—with exact hex recoloring in the Palette tab.',
    defaultDemoId: 'wolf',
    defaultExportFormat: 'svg',
    presetOptions: {
      autoColors: true,
      removeBackground: false,
      speckleFilter: 10,
      cornerSharpness: 76,
      smoothing: 42,
      pathPrecision: 78,
      preset: 'standard',
    },
    highlights: [
      {
        title: 'High-Precision Geometric Corners',
        body: 'Pre-tuned to 76% corner sharpness and 78% path precision so sharp logotypes and shields stay crisp.',
      },
      {
        title: 'Exact Brand Hex Recoloring',
        body: 'Click any extracted swatch in the Palette tab to dial in your exact Pantone/Brand hex codes.',
      },
      {
        title: 'Print-Ready Vector PDF & SVG',
        body: 'Export true resolution-independent Vector PDF 1.4 or clean SVG master files ready for billboards and merch.',
      },
    ],
    workflowSteps: [
      {
        step: '01',
        title: 'Upload your raster logo',
        detail: 'Tip: if your logo is under 300px wide, sharpen it in our Upscaler first and click Send to Vectorizer.',
      },
      {
        step: '02',
        title: 'Lock brand colors & remove BG',
        detail: 'Recolor any extracted swatch to your exact brand hex and strip the background cleanly.',
      },
      {
        step: '03',
        title: 'Export SVG & Vector PDF',
        detail: 'Download scalable SVG for web/Figma and native Vector PDF for commercial printers.',
      },
    ],
    faqs: [
      {
        q: 'Can I vectorize a tiny 200×200 pixelated logo?',
        a: 'Yes! For best results on very small logos, run them through our 2×/4× Logo Upscaler & Denoiser tool first, then click "Send to Vectorizer".',
      },
      {
        q: 'Is the exported PDF a true vector file?',
        a: 'Yes. VectorCraft writes native PDF 1.4 vector path operators (lines and cubic Beziers)—never an embedded bitmap image.',
      },
    ],
    relatedSlugs: ['png-to-svg', 'jpg-to-svg', 'cricut-svg', 'png-to-dxf'],
  },
  {
    slug: 'jpg-to-eps',
    path: '/jpg-to-eps',
    shortTitle: 'JPG to EPS',
    inputLabel: 'JPG',
    outputLabel: 'EPS',
    category: 'format',
    titleTag: 'JPG to EPS Converter — Print-Ready PostScript Vectors | VectorCraft',
    metaDescription:
      'Convert JPG logos and artwork into true Encapsulated PostScript (EPSF-3.0) vector master files with native cubic Beziers for Illustrator, CorelDRAW, and commercial printing.',
    h1: 'JPG to EPS Converter',
    subtitle:
      'Convert raster JPEGs into standards-compliant Encapsulated PostScript (EPSF-3.0) vector files ready for commercial print shops, screen printers, and Adobe Illustrator.',
    defaultDemoId: 'wolf',
    defaultExportFormat: 'eps',
    presetOptions: {
      autoColors: true,
      speckleFilter: 12,
      cornerSharpness: 72,
      smoothing: 48,
      pathPrecision: 74,
      preset: 'standard',
    },
    highlights: [
      {
        title: 'True PostScript EPSF-3.0 Paths',
        body: 'Writes native moveto, lineto, and curveto PostScript instructions rather than wrapping a bitmap inside an EPS shell.',
      },
      {
        title: 'Commercial Print & Sign Shop Ready',
        body: 'Opens cleanly in Adobe Illustrator, CorelDRAW, Affinity Designer, and legacy RIP print workflows.',
      },
      {
        title: 'JPEG Artifact Cleanup Included',
        body: 'Pre-tuned speckle cleanup and edge-halo suppression remove compression noise before tracing.',
      },
    ],
    workflowSteps: [
      {
        step: '01',
        title: 'Upload your JPG artwork',
        detail: 'Drop or paste any JPEG logo, emblem, or scan directly onto the live stage.',
      },
      {
        step: '02',
        title: 'Refine colors & corners',
        detail: 'Recolor brand swatches in the Palette tab or strip the background with Outer Mask.',
      },
      {
        step: '03',
        title: 'Export .EPS master file',
        detail: 'Click EPS in the toolbar or open Export to download Standard, Exact Cutout, or Cutting Strokes EPS.',
      },
    ],
    faqs: [
      {
        q: 'Is the exported EPS file truly scalable vector artwork?',
        a: 'Yes. VectorCraft outputs genuine PostScript Level 2 / EPSF-3.0 cubic Bezier paths with exact BoundingBox coordinates.',
      },
      {
        q: 'Should I choose EPS or SVG for commercial print shops?',
        a: 'Many legacy screen-print, embroidery, and signage vendors still request EPS or Vector PDF. VectorCraft lets you export EPS, PDF, and SVG from the exact same trace.',
      },
    ],
    relatedSlugs: ['jpg-to-svg', 'logo-to-vector', 'png-to-dxf', 'png-to-svg'],
  },
];

export function getConverterRoute(slug: string): ConverterSeoRoute | undefined {
  return CONVERTER_SEO_ROUTES.find((r) => r.slug === slug);
}

export interface UtilityToolMeta {
  id: string;
  path: string;
  title: string;
  tagline: string;
  badge: string;
  keywords: string;
}

export const UTILITY_TOOLS: UtilityToolMeta[] = [
  {
    id: 'background-remover',
    path: '/tools/background-remover',
    title: 'Background Remover',
    tagline: 'Strip outer or color-matched backgrounds into crisp transparent PNGs and feed straight into the vectorizer.',
    badge: 'Pre-Processing',
    keywords: 'remove background, transparent png maker',
  },
  {
    id: 'upscaler',
    path: '/tools/upscaler',
    title: 'Logo Upscaler & Denoiser',
    tagline: 'Upscale blurry 200×200 logos 2× or 4× while removing JPEG compression blocks and sharpening edges.',
    badge: 'Pre-Processing',
    keywords: 'upscale image, unblur logo, remove jpeg artifacts',
  },
  {
    id: 'palette-extractor',
    path: '/tools/palette-extractor',
    title: 'Color Palette Extractor',
    tagline: 'Extract dominant HEX, RGB, and HSL brand colors from any image with CSS variables and SVG swatch strips.',
    badge: 'Design Utility',
    keywords: 'color palette from image, image to hex',
  },
  {
    id: 'svg-optimizer',
    path: '/tools/svg-optimizer',
    title: 'SVG Optimizer & Minifier',
    tagline: 'Strip editor metadata, comments, and excess decimals to shrink SVG file size for faster web delivery.',
    badge: 'Developer Tool',
    keywords: 'minify svg, compress svg, svg cleaner',
  },
  {
    id: 'svg-to-png',
    path: '/tools/svg-to-png',
    title: 'SVG to PNG Converter',
    tagline: 'Render any SVG into ultra-crisp PNG at custom scale or print DPI (72–600 DPI) with transparent or solid fill.',
    badge: 'Format Utility',
    keywords: 'svg to png, custom dpi png converter',
  },
  {
    id: 'signature-to-vector',
    path: '/tools/signature-to-vector',
    title: 'Signature to Vector',
    tagline: 'Draw or upload a photo of a handwritten signature to strip paper shadows and export transparent PNG or SVG.',
    badge: 'Niche Converter',
    keywords: 'signature to png, transparent signature maker, signature to svg',
  },
  {
    id: 'photo-to-line-art',
    path: '/tools/photo-to-line-art',
    title: 'Photo to Line Art & Stencil',
    tagline: 'Turn images into clean vector sketch outlines or bold Cricut/laser stencils for coloring books, tattoos, and engraving.',
    badge: 'Niche Converter',
    keywords: 'photo to line art, image to stencil, photo to sketch svg',
  },
  {
    id: 'halftone-generator',
    path: '/tools/halftone-generator',
    title: 'Halftone Dot Generator',
    tagline: 'Convert artwork into vector SVG halftone dots, diamonds, or engraving lines for screen printing, DTF, and lasers.',
    badge: 'Maker & Print',
    keywords: 'halftone image generator, halftone svg, dtf screen printing',
  },
  {
    id: 'favicon-generator',
    path: '/tools/favicon-generator',
    title: 'Favicon & App Icon Pack',
    tagline: 'Generate multi-size favicon.ico, Apple Touch 180px, Android 512px, site.webmanifest, and HTML snippet in one ZIP.',
    badge: 'Developer Tool',
    keywords: 'favicon generator from png, svg to ico, app icon generator',
  },
  {
    id: 'mockup-generator',
    path: '/tools/mockup-generator',
    title: 'Logo Merch Mockup Studio',
    tagline: 'Preview any vectorized logo on a crewneck t-shirt, ceramic coffee mug, or letterpress business card and export PNG.',
    badge: 'Maker & Print',
    keywords: 'logo mockup generator, t-shirt mockup, mug logo preview',
  },
];
