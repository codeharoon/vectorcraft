import type { Metadata } from 'next';
import { FullscreenVectorEditor } from '@/components/FullscreenVectorEditor';

export const metadata: Metadata = {
  title: 'Vector Editor — Refine & Download Vector | VectorCraft',
  description:
    'Interactive vector editor to refine background removal, color palette, regions, geometry, and corners, and download SVG, DXF, EPS, Vector PDF, or PNG.',
  robots: {
    index: false,
    follow: true,
  },
};

export default function EditorPage() {
  return <FullscreenVectorEditor />;
}
