import { CONVERTER_SEO_ROUTES, type SeoFaqItem } from '@/data/seoRoutes';
import { BLOG_FAQS, TOOL_FAQS, TOOLS_HUB_FAQS } from '@/data/toolFaqs';
import { fetchPageOverride } from '@/lib/blogApi';

export type EditablePageGroup = 'Core' | 'Converters' | 'Tools';

export interface EditablePageDefault {
  pageKey: string;
  label: string;
  group: EditablePageGroup;
  supportsHeroCopy: boolean;
  seoTitle: string;
  seoDescription: string;
  h1: string;
  subtitle: string;
  faqs: SeoFaqItem[];
}

export const HOME_DEFAULT_FAQS: SeoFaqItem[] = [
  {
    q: 'Is VectorCraft completely free to use?',
    a: 'Yes. All 24 tools and vector converters—including SVG, AutoCAD DXF, PostScript EPS, native Vector PDF, and batch ZIP exports—are 100% free with no account signup and no watermarks.',
  },
  {
    q: 'Does VectorCraft truly vectorize images or just embed bitmaps?',
    a: 'VectorCraft builds genuine resolution-independent vector paths from straight lines and smooth cubic Bezier curves using a shared-boundary Vector Graph—never an embedded PNG inside an SVG or PDF shell.',
  },
  {
    q: 'Which input and output file formats are supported?',
    a: 'You can upload PNG, JPG, WebP, GIF, and BMP images up to 30 MB and export clean SVG, AutoCAD R2000 DXF, Encapsulated PostScript (EPSF-3.0), native Vector PDF 1.4, and upscaled transparent PNG.',
  },
  {
    q: 'Can I make cut files for Cricut, LightBurn, and CNC laser cutters?',
    a: 'Yes. Switch to the Cutting Strokes preset for thin hairline outlines (ideal for LightBurn, Glowforge, xTool, and CNC), or use Exact Cutout mode with Outer Mask background removal for multi-color Cricut Design Space vinyl layers.',
  },
  {
    q: 'How can I get cleaner vectors from a blurry or low-resolution logo?',
    a: 'Open our free Logo Upscaler & Denoiser or Background Remover first to remove JPEG compression artifacts and sharpen edges, then click "Send to Vectorizer" to trace the enhanced result directly.',
  },
  {
    q: 'Can I edit colors or remove the background after tracing?',
    a: 'Yes. Open the Palette tab to click any extracted color swatch and recolor, hide, or merge layers live. Under BG & Style, toggle Remove Background in Outer Mask mode to strip border backgrounds while preserving interior white highlights.',
  },
];

const TOOL_PAGE_DEFAULTS: Array<{
  slug: string;
  label: string;
  seoTitle: string;
  seoDescription: string;
}> = [
  {
    slug: 'background-remover',
    label: 'Background Remover',
    seoTitle: 'Free Background Remover & Transparent PNG Maker | VectorCraft',
    seoDescription:
      'Remove image backgrounds cleanly with outer flood-fill or color matching and soft edge feathering. Download transparent PNGs or send straight to the SVG vectorizer.',
  },
  {
    slug: 'upscaler',
    label: 'Logo Upscaler & Denoiser',
    seoTitle: 'Free Logo Upscaler & JPEG Artifact Denoiser | VectorCraft',
    seoDescription:
      'Upscale blurry low-resolution logos 2x or 4x while removing JPEG compression blocks and sharpening edges before converting them to SVG.',
  },
  {
    slug: 'palette-extractor',
    label: 'Color Palette Extractor',
    seoTitle: 'Free Color Palette Extractor — Image to HEX, RGB, HSL & CSS Variables | VectorCraft',
    seoDescription:
      'Extract exact dominant brand colors from any logo or image in HEX, RGB, HSL, CSS variables, and downloadable SVG swatch strips.',
  },
  {
    slug: 'svg-optimizer',
    label: 'SVG Optimizer & Minifier',
    seoTitle: 'Free SVG Optimizer & Minifier — Compress & Clean SVG Code | VectorCraft',
    seoDescription:
      'Minify and clean SVG files online by stripping editor metadata, comments, empty groups, and excess decimal precision with live byte savings.',
  },
  {
    slug: 'svg-to-png',
    label: 'SVG to PNG (DPI)',
    seoTitle: 'Free SVG to PNG Converter — Custom Print DPI & Transparent Background | VectorCraft',
    seoDescription:
      'Convert SVG vectors into crisp high-resolution PNG images at 72, 150, 300, or 600 DPI with transparent or custom solid backgrounds.',
  },
  {
    slug: 'signature-to-vector',
    label: 'Signature to Vector',
    seoTitle: 'Free Signature to Vector & Transparent PNG Maker | VectorCraft',
    seoDescription:
      'Convert a photo of a handwritten signature on paper—or draw one directly—into a crisp transparent PNG or scalable SVG for contracts, stamps, and laser engraving.',
  },
  {
    slug: 'photo-to-line-art',
    label: 'Photo to Line Art',
    seoTitle: 'Free Photo to Line Art, Sketch & Stencil Vector Converter | VectorCraft',
    seoDescription:
      'Turn photos and illustrations into clean vector line art sketches or bold stencils (SVG & transparent PNG) for coloring books, tattoos, Cricut, and laser engraving.',
  },
  {
    slug: 'halftone-generator',
    label: 'Halftone Generator',
    seoTitle: 'Free Halftone Dot SVG Generator — Screen Printing, DTF & Laser Engraving | VectorCraft',
    seoDescription:
      'Convert photos into crisp vector SVG halftone dot, diamond, or engraving line patterns at custom screen angles for screen printing, DTF, and laser engraving.',
  },
  {
    slug: 'favicon-generator',
    label: 'Favicon & App Icon Pack',
    seoTitle: 'Free Favicon & App Icon Generator — Multi-Size ICO, Apple Touch & Manifest ZIP | VectorCraft',
    seoDescription:
      'Generate a complete website icon bundle from PNG or SVG: multi-size favicon.ico, Apple Touch 180px, Android 192/512px, site.webmanifest, and HTML snippet.',
  },
  {
    slug: 'mockup-generator',
    label: 'Logo Merch Mockups',
    seoTitle: 'Free Logo Merch Mockup Generator — Preview Logo on T-Shirt, Mug & Card | VectorCraft',
    seoDescription:
      'Preview your SVG or PNG logo on a crewneck t-shirt, ceramic coffee mug, or letterpress business card and export high-resolution PNG mockups for free.',
  },
  {
    slug: 'svg-editor',
    label: 'SVG Editor & Recolor',
    seoTitle: 'Free SVG Editor & Recolor Tool Online — Change SVG Colors Instantly | VectorCraft',
    seoDescription:
      'Upload or paste any SVG file to recolor every shape live, flip, rotate, add canvas padding or solid backdrop, inspect wireframe outlines, and export SVG or PNG.',
  },
  {
    slug: 'batch-vectorizer',
    label: 'Batch Vectorizer (.ZIP)',
    seoTitle: 'Free Batch Image Vectorizer — Bulk Convert PNG/JPG to SVG, DXF, PDF & EPS ZIP | VectorCraft',
    seoDescription:
      'Bulk convert up to 20 PNG, JPG, WebP, GIF, or BMP images into SVG, AutoCAD DXF, Vector PDF, or EPS at once and download a single ZIP archive for free.',
  },
];

export const EDITABLE_PAGES: EditablePageDefault[] = [
  {
    pageKey: '/',
    label: 'Home — Core Vectorizer',
    group: 'Core',
    supportsHeroCopy: true,
    seoTitle: 'VectorCraft — Free Image to Vector Converter (SVG, DXF, EPS, Vector PDF)',
    seoDescription:
      'Convert PNG, JPG, WebP, GIF, and BMP images into clean shared-boundary SVG, AutoCAD DXF, EPSF-3.0, and native Vector PDF files for free—no login or watermarks.',
    h1: 'Online Image Vectorizer for All Your Needs',
    subtitle:
      'Convert PNG, JPG, WebP, GIF, and BMP images into crisp vectors — anytime, anywhere.',
    faqs: HOME_DEFAULT_FAQS,
  },
  {
    pageKey: '/tools',
    label: 'All Tools Hub (/tools)',
    group: 'Core',
    supportsHeroCopy: true,
    seoTitle:
      'All 24 Free Image & Vector Tools — Converters, BG Remover, Upscaler & SVG Utilities | VectorCraft',
    seoDescription:
      'Explore all 24 free VectorCraft tools: PNG/JPG/WebP/GIF/BMP to SVG, EPS, PDF, DXF, Cricut & LightBurn converters, Background Remover, Upscaler, Signature, Halftone, Favicon Pack, SVG Editor & Batch Vectorizer.',
    h1: 'Image Cleanup, Vector Converters & Maker Utilities',
    subtitle:
      'Pre-process messy logos, convert raster artwork to SVG, EPS, Vector PDF, or AutoCAD DXF, edit SVGs, and batch-export ZIP archives—all completely free.',
    faqs: TOOLS_HUB_FAQS,
  },
  {
    pageKey: '/blog',
    label: 'Blog Index (/blog)',
    group: 'Core',
    supportsHeroCopy: true,
    seoTitle: 'VectorCraft Blog — Vectorization Guides, Cricut Cut Files & Laser Prep',
    seoDescription:
      'Tutorials and workflows for converting PNG/JPG to SVG, EPS, DXF, and Vector PDF, preparing Cricut layers, cleaning blurry logos, and engraving on LightBurn.',
    h1: 'VectorCraft Blog',
    subtitle:
      'Practical playbooks for crisp vector tracing, Cricut & vinyl cut layers, commercial print formats, and laser engraving workflows.',
    faqs: BLOG_FAQS,
  },
  ...CONVERTER_SEO_ROUTES.map((route): EditablePageDefault => ({
    pageKey: route.path,
    label: route.shortTitle,
    group: 'Converters',
    supportsHeroCopy: true,
    seoTitle: route.titleTag,
    seoDescription: route.metaDescription,
    h1: route.h1,
    subtitle: route.subtitle,
    faqs: route.faqs,
  })),
  ...TOOL_PAGE_DEFAULTS.map((tool): EditablePageDefault => ({
    pageKey: `/tools/${tool.slug}`,
    label: tool.label,
    group: 'Tools',
    supportsHeroCopy: false,
    seoTitle: tool.seoTitle,
    seoDescription: tool.seoDescription,
    h1: tool.label,
    subtitle: '',
    faqs: TOOL_FAQS[tool.slug] ?? [],
  })),
];

export function getEditablePageDefault(pageKey: string): EditablePageDefault | undefined {
  return EDITABLE_PAGES.find((p) => p.pageKey === pageKey);
}

export interface ResolvedPageContent {
  seoTitle: string;
  seoDescription: string;
  h1: string;
  subtitle: string;
  faqs: SeoFaqItem[];
  isCustomized: boolean;
}

export async function getResolvedPageContent(
  pageKey: string,
): Promise<ResolvedPageContent> {
  const def = getEditablePageDefault(pageKey);
  const fallback: ResolvedPageContent = {
    seoTitle: def?.seoTitle || 'VectorCraft',
    seoDescription: def?.seoDescription || '',
    h1: def?.h1 || '',
    subtitle: def?.subtitle || '',
    faqs: def?.faqs || [],
    isCustomized: false,
  };

  const override = await fetchPageOverride(pageKey);
  if (!override) return fallback;

  return {
    seoTitle: override.seoTitle || fallback.seoTitle,
    seoDescription: override.seoDescription || fallback.seoDescription,
    h1: override.h1 || fallback.h1,
    subtitle: override.subtitle || fallback.subtitle,
    faqs: override.faqs !== null ? override.faqs : fallback.faqs,
    isCustomized: true,
  };
}
