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
