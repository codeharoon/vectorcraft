'use client';

import React, { createContext, useCallback, useContext, useState } from 'react';
import type { VectorizeOptions } from '../engine';
import type { ExportFormat } from '../components/ExportModal';

export interface PendingTransfer {
  blob?: Blob;
  srcUrl: string;
  filename: string;
  demoId?: string;
  presetOptions?: Partial<VectorizeOptions>;
  defaultExportFormat?: ExportFormat;
  returnPath?: string;
}

export interface PendingMockup {
  srcUrl: string;
  filename: string;
}

interface TransferContextValue {
  pending: PendingTransfer | null;
  setTransfer: (item: PendingTransfer) => void;
  consumeTransfer: () => PendingTransfer | null;
  pendingMockup: PendingMockup | null;
  setMockupLogo: (item: PendingMockup) => void;
  consumeMockupLogo: () => PendingMockup | null;
}

const TransferContext = createContext<TransferContextValue | null>(null);

export const TransferProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [pending, setPending] = useState<PendingTransfer | null>(null);
  const [pendingMockup, setPendingMockup] = useState<PendingMockup | null>(null);

  const setTransfer = useCallback((item: PendingTransfer) => {
    setPending(item);
  }, []);

  const consumeTransfer = useCallback(() => {
    const current = pending;
    setPending(null);
    return current;
  }, [pending]);

  const setMockupLogo = useCallback((item: PendingMockup) => {
    setPendingMockup(item);
  }, []);

  const consumeMockupLogo = useCallback(() => {
    const current = pendingMockup;
    setPendingMockup(null);
    return current;
  }, [pendingMockup]);

  return (
    <TransferContext.Provider
      value={{
        pending,
        setTransfer,
        consumeTransfer,
        pendingMockup,
        setMockupLogo,
        consumeMockupLogo,
      }}
    >
      {children}
    </TransferContext.Provider>
  );
};

export function useTransfer(): TransferContextValue {
  const ctx = useContext(TransferContext);
  if (!ctx) throw new Error('useTransfer must be used inside TransferProvider');
  return ctx;
}
