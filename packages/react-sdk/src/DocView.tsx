'use client';

import React, {
  useEffect,
  useRef,
  useImperativeHandle,
  forwardRef,
  useState,
  useMemo,
  useCallback,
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
    showBackButton = true,
    onDocumentLoaded,
    onPageChanged,
    onZoomChanged,
    onError,
    onShare,
    onOpenWith,
    onBack,
    onReady,
  } = props;

  const iframeRef = useRef<HTMLIFrameElement>(null);
  const hostBridge = useMemo(() => new HostBridge(), []);
  const [isViewerReady, setIsViewerReady] = useState(false);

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

  const config: DocViewConfig = useMemo(
    () => ({
      theme,
      allowDownload,
      allowPrint,
      allowFullscreen,
      initialPage,
      initialZoom,
      showToolbar,
      showSidebar,
      showBackButton,
    }),
    [theme, allowDownload, allowPrint, allowFullscreen, initialPage, initialZoom, showToolbar, showSidebar, showBackButton]
  );

  // Construct iframe viewer URL (avoid cross-origin blob: URLs in query string!)
  const iframeSrc = useMemo(() => {
    const base = hostedUrl.replace(/\/$/, '');

    // Case A: Session-based
    if (typeof source === 'object' && source !== null && 'sessionId' in source) {
      return `${base}/view/${source.sessionId}`;
    }

    const params = new URLSearchParams({
      theme,
      embedded: 'true',
      showEmptyState: 'false',
      allowDownload: String(allowDownload),
      allowPrint: String(allowPrint),
      showBackButton: String(showBackButton),
    });

    // Case B: Direct remote URL (string)
    if (typeof source === 'string' && !source.startsWith('blob:')) {
      params.set('url', source);
    }

    return `${base}?${params.toString()}`;
  }, [hostedUrl, source, theme, allowDownload, allowPrint]);

  // Transmit document to viewer via postMessage
  const dispatchDocument = useCallback(async () => {
    if (!isViewerReady || !source) return;

    if (source instanceof Blob || (typeof File !== 'undefined' && source instanceof File)) {
      try {
        const buffer = await source.arrayBuffer();
        const uint8 = new Uint8Array(buffer);
        hostBridge.send({
          type: 'OPEN_DOCUMENT',
          payload: {
            source: {
              type: 'local_bytes',
              data: uint8,
              filename: filename || (source instanceof File ? source.name : 'document.pdf'),
            },
            config,
          },
        });
      } catch (err: any) {
        onError?.({ code: 'FILE_READ_ERROR', message: err?.message || 'Failed to read local file bytes' });
      }
    } else if (typeof source === 'string') {
      hostBridge.send({
        type: 'OPEN_DOCUMENT',
        payload: {
          source: {
            type: 'url',
            url: source,
            filename: filename || source.split('/').pop()?.split('?')[0] || 'document.pdf',
          },
          config,
        },
      });
    }
  }, [isViewerReady, source, filename, config, hostBridge, onError]);

  // Dispatch whenever viewer becomes ready OR when source updates
  useEffect(() => {
    if (isViewerReady) {
      dispatchDocument();
    }
  }, [isViewerReady, dispatchDocument]);

  // Connect HostBridge to iframe & wire callbacks
  useEffect(() => {
    hostBridge.setIframe(iframeRef.current);

    const unsubReady = hostBridge.on('VIEWER_READY', () => {
      setIsViewerReady(true);
      onReady?.();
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

    const unsubShare = hostBridge.on('SHARE_DOCUMENT', (payload) => {
      onShare?.(payload);
    });

    const unsubOpenWith = hostBridge.on('OPEN_WITH', (payload) => {
      onOpenWith?.(payload);
    });

    const unsubBack = hostBridge.on('NAVIGATE_BACK', () => {
      if (onBack) {
        onBack();
      } else if (typeof window !== 'undefined' && window.history.length > 1) {
        window.history.back();
      }
    });

    return () => {
      unsubReady();
      unsubLoaded();
      unsubPage();
      unsubZoom();
      unsubError();
      unsubShare();
      unsubOpenWith();
      unsubBack();
      hostBridge.destroy();
    };
  }, [
    hostBridge,
    onReady,
    onDocumentLoaded,
    onPageChanged,
    onZoomChanged,
    onError,
    onShare,
    onOpenWith,
    onBack,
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
        allow="fullscreen; web-share; clipboard-write"
      />
    </div>
  );
});

DocView.displayName = 'DocView';
