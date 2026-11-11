'use client';

import React, {
  useEffect,
  useRef,
  useImperativeHandle,
  forwardRef,
  useState,
  useMemo,
} from 'react';
import { HostBridge, DocViewConfig } from '@docview/viewer-bridge';
import { DocViewProps, DocViewRef } from './types';

export const DocView = forwardRef<DocViewRef, DocViewProps>((props, ref) => {
  const {
    source,
    hostedUrl = 'http://localhost:3000',
    filename,
    theme = 'dark',
    className = '',
    style = {},
    allowDownload = true,
    allowPrint = true,
    allowFullscreen = true,
    initialPage = 1,
    initialZoom = 'fit-width',
    showToolbar = true,
    showSidebar = true,
    onDocumentLoaded,
    onPageChanged,
    onZoomChanged,
    onError,
    onReady,
  } = props;

  const iframeRef = useRef<HTMLIFrameElement>(null);
  const hostBridge = useMemo(() => new HostBridge(), []);
  const [isViewerReady, setIsViewerReady] = useState(false);
  const [blobUrl, setBlobUrl] = useState<string | null>(null);

  // Expose imperative handle
  useImperativeHandle(ref, () => ({
    goToPage: (pageNumber: number) => {
      hostBridge.send({ type: 'GO_TO_PAGE', payload: { pageNumber } });
    },
    setZoom: (zoom) => {
      hostBridge.send({ type: 'SET_ZOOM', payload: { zoom } });
    },
    setTheme: (t) => {
      hostBridge.send({ type: 'SET_THEME', payload: { theme: t } });
    },
    searchText: (query: string, direction = 'next') => {
      hostBridge.send({ type: 'SEARCH_TEXT', payload: { query, direction } });
    },
    download: () => {
      hostBridge.send({ type: 'TRIGGER_DOWNLOAD' });
    },
    print: () => {
      hostBridge.send({ type: 'TRIGGER_PRINT' });
    },
  }));

  // Handle local File or Blob objects
  useEffect(() => {
    if (typeof window === 'undefined') return;

    if (source instanceof Blob || (typeof File !== 'undefined' && source instanceof File)) {
      const url = URL.createObjectURL(source);
      setBlobUrl(url);
      return () => {
        URL.revokeObjectURL(url);
      };
    } else {
      setBlobUrl(null);
    }
  }, [source]);

  // Construct iframe viewer URL
  const iframeSrc = useMemo(() => {
    const base = hostedUrl.replace(/\/$/, '');

    // Case A: Session-based
    if (typeof source === 'object' && 'sessionId' in source) {
      return `${base}/view/${source.sessionId}`;
    }

    // Case B: Direct URL or local Blob URL
    const activeUrl = blobUrl || (typeof source === 'string' ? source : null);
    if (!activeUrl) return `${base}`;

    const params = new URLSearchParams({
      url: activeUrl,
      theme,
      allowDownload: String(allowDownload),
      allowPrint: String(allowPrint),
    });

    return `${base}?${params.toString()}`;
  }, [hostedUrl, source, blobUrl, theme, allowDownload, allowPrint]);

  // Connect HostBridge to iframe
  useEffect(() => {
    hostBridge.setIframe(iframeRef.current);

    const unsubReady = hostBridge.on('VIEWER_READY', () => {
      setIsViewerReady(true);
      onReady?.();

      // Configure viewer upon readiness
      const config: DocViewConfig = {
        theme,
        allowDownload,
        allowPrint,
        allowFullscreen,
        initialPage,
        initialZoom,
        showToolbar,
        showSidebar,
      };

      if (blobUrl || typeof source === 'string') {
        hostBridge.send({
          type: 'OPEN_DOCUMENT',
          payload: {
            source: {
              type: 'url',
              url: blobUrl || (source as string),
              filename: filename || (source instanceof File ? source.name : 'document.pdf'),
            },
            config,
          },
        });
      }
    });

    const unsubLoaded = hostBridge.on('DOCUMENT_LOADED', (payload) => {
      onDocumentLoaded?.(payload);
    });

    const unsubPage = hostBridge.on('PAGE_CHANGED', (payload) => {
      onPageChanged?.(payload);
    });

    const unsubZoom = hostBridge.on('ZOOM_CHANGED', (payload) => {
      onZoomChanged?.(payload);
    });

    const unsubError = hostBridge.on('DOCUMENT_ERROR', (payload) => {
      onError?.(payload);
    });

    return () => {
      unsubReady();
      unsubLoaded();
      unsubPage();
      unsubZoom();
      unsubError();
      hostBridge.destroy();
    };
  }, [
    hostBridge,
    source,
    blobUrl,
    filename,
    theme,
    allowDownload,
    allowPrint,
    allowFullscreen,
    initialPage,
    initialZoom,
    showToolbar,
    showSidebar,
    onReady,
    onDocumentLoaded,
    onPageChanged,
    onZoomChanged,
    onError,
  ]);

  return (
    <div
      className={`docview-container relative w-full h-full min-h-[400px] overflow-hidden ${className}`}
      style={style}
    >
      <iframe
        ref={iframeRef}
        src={iframeSrc}
        title={filename || 'DocView Document'}
        className="w-full h-full border-none block"
        allow="fullscreen"
      />
    </div>
  );
});

DocView.displayName = 'DocView';
