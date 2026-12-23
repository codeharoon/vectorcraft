import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { SiteNav } from './components/SiteNav';
import { TransferProvider } from './context/TransferContext';
import { CONVERTER_SEO_ROUTES } from './data/seoRoutes';
import { HomeStudioPage } from './pages/HomeStudioPage';
import { ToolsHubPage } from './pages/ToolsHubPage';
import { ConverterLandingPage } from './pages/ConverterLandingPage';
import { BackgroundRemoverPage } from './pages/tools/BackgroundRemoverPage';
import { UpscalerPage } from './pages/tools/UpscalerPage';
import { PaletteExtractorPage } from './pages/tools/PaletteExtractorPage';
import { SvgOptimizerPage } from './pages/tools/SvgOptimizerPage';
import { SvgToPngPage } from './pages/tools/SvgToPngPage';
import { SignatureToVectorPage } from './pages/tools/SignatureToVectorPage';
import { LineArtPage } from './pages/tools/LineArtPage';
import { HalftonePage } from './pages/tools/HalftonePage';
import { FaviconGeneratorPage } from './pages/tools/FaviconGeneratorPage';
import { MockupGeneratorPage } from './pages/tools/MockupGeneratorPage';
import { SvgEditorPage } from './pages/tools/SvgEditorPage';
import { BatchVectorizerPage } from './pages/tools/BatchVectorizerPage';

export default function App() {
  return (
    <BrowserRouter>
      <TransferProvider>
        <div className="app-frame">
          <SiteNav />
          <Routes>
            <Route path="/" element={<HomeStudioPage />} />
            <Route path="/tools" element={<ToolsHubPage />} />
            <Route path="/tools/background-remover" element={<BackgroundRemoverPage />} />
            <Route path="/tools/upscaler" element={<UpscalerPage />} />
            <Route path="/tools/palette-extractor" element={<PaletteExtractorPage />} />
            <Route path="/tools/svg-optimizer" element={<SvgOptimizerPage />} />
            <Route path="/tools/svg-to-png" element={<SvgToPngPage />} />
            <Route path="/tools/signature-to-vector" element={<SignatureToVectorPage />} />
            <Route path="/tools/photo-to-line-art" element={<LineArtPage />} />
            <Route path="/tools/halftone-generator" element={<HalftonePage />} />
            <Route path="/tools/favicon-generator" element={<FaviconGeneratorPage />} />
            <Route path="/tools/mockup-generator" element={<MockupGeneratorPage />} />
            <Route path="/tools/svg-editor" element={<SvgEditorPage />} />
            <Route path="/tools/batch-vectorizer" element={<BatchVectorizerPage />} />
            {CONVERTER_SEO_ROUTES.map((route) => (
              <Route
                key={route.slug}
                path={route.path}
                element={<ConverterLandingPage route={route} />}
              />
            ))}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </div>
      </TransferProvider>
    </BrowserRouter>
  );
}
