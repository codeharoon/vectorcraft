import React from 'react';
import { VectorizerStudio } from '../components/VectorizerStudio';
import { usePageSeo } from '../hooks/usePageSeo';

export const HomeStudioPage: React.FC = () => {
  usePageSeo({
    title: 'VectorCraft — Image to Vector Converter (SVG, DXF, Vector PDF)',
    description:
      'Convert PNG, JPG, WebP, and GIF images into crisp shared-boundary SVG, DXF, Vector PDF, and clean PNG graphics with live curve, corner, and palette controls.',
    path: '/',
  });

  return <VectorizerStudio routeKey="home" initialDemoId="wolf" />;
};
