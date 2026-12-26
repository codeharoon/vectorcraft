'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import { SiteFooter } from '@/components/SiteFooter';
import { SiteNav } from '@/components/SiteNav';

export function AppChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || '/';
  const isFullscreenEditor = pathname === '/editor' || pathname.startsWith('/editor/');

  if (isFullscreenEditor) {
    return <div className="app-frame app-frame-editor">{children}</div>;
  }

  return (
    <div className="app-frame">
      <SiteNav />
      <div className="app-content">{children}</div>
      <SiteFooter />
    </div>
  );
}
