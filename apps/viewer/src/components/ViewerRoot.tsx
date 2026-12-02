'use client';

import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  DocumentSource,
  DocViewConfig,
  ViewerTheme,
  ViewerScrollMode,
  ViewerBridge,
  SepiaPreset,
} from '@docview/viewer-bridge';
import {
  PdfDocumentAdapter,
  DocumentMetadata,
  detectDocumentFormat,
} from '@docview/viewer-core';
import { Toolbar } from './Toolbar';
import { Sidebar } from './Sidebar';
import { DocumentViewport } from './DocumentViewport';
import { ReadingComfortPopover } from './ReadingComfortPopover';
import { EmptyState } from './EmptyState';

const ZOOM_STEPS = [0.5, 0.67, 0.75, 0.85, 1.0, 1.15, 1.25, 1.5, 1.75, 2.0, 2.5, 3.0];

interface ViewerRootProps {
  initialSource?: DocumentSource | null;
  initialConfig?: DocViewConfig;
}

export const ViewerRoot: React.FC<ViewerRootProps> = ({
  initialSource = null,
  initialConfig = {},
}) => {
  const [source, setSource] = useState<DocumentSource | null>(initialSource);
  const [config, setConfig] = useState<DocViewConfig>(initialConfig);
  const [currentPage, setCurrentPage] = useState<number>(initialConfig.initialPage || 1);
  const [zoom, setZoom] = useState<number>(
    typeof initialConfig.initialZoom === 'number' ? initialConfig.initialZoom : 1.0
  );
  const [scrollMode, setScrollMode] = useState<ViewerScrollMode>(
    initialConfig.scrollMode || 'continuous'
  );
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [comfortOpen, setComfortOpen] = useState(false);
  const [navbarVisible, setNavbarVisible] = useState(true);
  const [sepiaPreset, setSepiaPreset] = useState<SepiaPreset>(initialConfig.sepiaPreset || 'default');
  const [dimmerOpacity, setDimmerOpacity] = useState<number>(initialConfig.dimmerOpacity || 0);
  const [shareToast, setShareToast] = useState<string | null>(null);

  const [isLoading, setIsLoading] = useState(false);
  const [loadingProgress, setLoadingProgress] = useState(0);
  const [error, setError] = useState<{ code: string; message: string } | null>(null);
  const [metadata, setMetadata] = useState<DocumentMetadata | null>(null);

  const rootContainerRef = useRef<HTMLDivElement>(null);
  const adapter = useMemo(() => new PdfDocumentAdapter(), []);
  const bridge = useMemo(() => new ViewerBridge(), []);

  const isEmbedded = useMemo(() => {
    if (typeof window === 'undefined') return false;
    if (config.embedded === true) return true;
    if (window.parent && window.parent !== window) return true;
    if (window.DocViewChannel || (window as any).flutter_inappwebview) return true;
    const params = new URLSearchParams(window.location.search);
    return params.get('embedded') === 'true';
  }, [config.embedded]);

  const shouldShowEmptyState = useMemo(() => {
    if (config.showEmptyState === false) return false;
    if (isEmbedded) return false;
    return true;
  }, [config.showEmptyState, isEmbedded]);

  const shouldShowBackButton = useMemo(() => {
    if (typeof config.showBackButton === 'boolean') return config.showBackButton;
    return isEmbedded;
  }, [config.showBackButton, isEmbedded]);

  // Document loading routine
  const loadDocument = useCallback(
    async (docSource: DocumentSource) => {
      setIsLoading(true);
      setLoadingProgress(10);
      setError(null);
      setComfortOpen(false);

      bridge.postMessage({
        type: 'DOCUMENT_LOAD_START',
        payload: { source: docSource },
      });

      try {
        const detectedFormat = detectDocumentFormat(
          docSource.data instanceof Uint8Array
            ? docSource.data
            : docSource.data instanceof ArrayBuffer
            ? new Uint8Array(docSource.data)
            : null,
          docSource.filename,
          docSource.mimeType
        );

        if (detectedFormat !== 'pdf' && detectedFormat !== 'office') {
          console.log(`[DocView] Loaded non-PDF format: ${detectedFormat}`);
        }

        const meta = await adapter.load(docSource, (pct) => {
          setLoadingProgress(Math.max(10, pct));
        });

        setMetadata(meta);
        setCurrentPage(config.initialPage || 1);
        setIsLoading(false);

        bridge.postMessage({
          type: 'DOCUMENT_LOADED',
          payload: {
            totalPages: meta.totalPages,
            title: meta.title,
            filename: meta.filename,
          },
        });
      } catch (err: any) {
        setIsLoading(false);
        const errPayload = {
          code: 'LOAD_ERROR',
          message: err?.message || 'Failed to parse or load document',
        };
        setError(errPayload);
        bridge.postMessage({
          type: 'DOCUMENT_ERROR',
          payload: errPayload,
        });
      }
    },
    [adapter, bridge, config.initialPage]
  );

  // Wire Inbound Bridge Commands (from Flutter or parent iframe)
  useEffect(() => {
    bridge.postMessage({
      type: 'VIEWER_READY',
      payload: { version: '1.0.0' },
    });

    const unsubOpen = bridge.on('OPEN_DOCUMENT', (payload) => {
      if (payload?.source) {
        if (payload.config) setConfig((prev) => ({ ...prev, ...payload.config }));
        setSource(payload.source);
        loadDocument(payload.source);
      }
    });

    const unsubGoTo = bridge.on('GO_TO_PAGE', (payload) => {
      if (typeof payload?.pageNumber === 'number') {
        setCurrentPage(payload.pageNumber);
      }
    });

    const unsubZoom = bridge.on('SET_ZOOM', (payload) => {
      if (typeof payload?.zoom === 'number') {
        setZoom(payload.zoom);
      }
    });

    const unsubScroll = bridge.on('SET_SCROLL_MODE', (payload) => {
      if (payload?.scrollMode) setScrollMode(payload.scrollMode);
    });

    return () => {
      unsubOpen();
      unsubGoTo();
      unsubZoom();
      unsubScroll();
    };
  }, [bridge, adapter, loadDocument]);

  // Load initialSource or query parameters on mount
  useEffect(() => {
    if (initialSource) {
      loadDocument(initialSource);
      return;
    }

    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const urlParam = params.get('url');
      const sessionParam = params.get('sessionId');
      const downloadParam = params.get('allowDownload');
      const embeddedParam = params.get('embedded');
      const emptyStateParam = params.get('showEmptyState');
      const backButtonParam = params.get('showBackButton');
      const sepiaParam = params.get('sepia') as SepiaPreset;
      const dimmerParam = params.get('dimmer');

      if (downloadParam !== null) {
        setConfig((prev) => ({ ...prev, allowDownload: downloadParam !== 'false' }));
      }
      if (embeddedParam !== null) {
        setConfig((prev) => ({ ...prev, embedded: embeddedParam === 'true' }));
      }
      if (emptyStateParam !== null) {
        setConfig((prev) => ({ ...prev, showEmptyState: emptyStateParam === 'true' }));
      }
      if (backButtonParam !== null) {
        setConfig((prev) => ({ ...prev, showBackButton: backButtonParam === 'true' }));
      }
      if (sepiaParam && ['default', 'cream', 'sepia', 'parchment'].includes(sepiaParam)) {
        setSepiaPreset(sepiaParam);
      }
      if (dimmerParam !== null) {
        const val = parseFloat(dimmerParam);
        if (!isNaN(val)) setDimmerOpacity(Math.min(Math.max(val, 0), 0.65));
      }

      if (urlParam) {
        const docSrc: DocumentSource = {
          type: 'url',
          url: urlParam,
          filename: urlParam.split('/').pop()?.split('?')[0] || 'document.pdf',
        };
        setSource(docSrc);
        loadDocument(docSrc);
      } else if (sessionParam) {
        const docSrc: DocumentSource = {
          type: 'session',
          sessionId: sessionParam,
          url: `/api/v1/sessions/${sessionParam}/content`,
        };
        setSource(docSrc);
        loadDocument(docSrc);
      }
    }
  }, [initialSource, loadDocument]);

  // Handle page change and notify bridge
  const handlePageChange = useCallback(
    (page: number) => {
      if (!metadata) return;
      const validPage = Math.max(1, Math.min(page, metadata.totalPages));
      setCurrentPage(validPage);
      bridge.postMessage({
        type: 'PAGE_CHANGED',
        payload: { currentPage: validPage, totalPages: metadata.totalPages },
      });
    },
    [metadata, bridge]
  );

  // Clean Zoom Increment/Decrement Step Logic
  const handleZoomIn = () => {
    const current = Math.round(zoom * 100) / 100;
    const nextStep = ZOOM_STEPS.find((s) => s > current + 0.02);
    const next = nextStep ? nextStep : Math.min(current + 0.2, 3.0);
    setZoom(next);
    bridge.postMessage({ type: 'ZOOM_CHANGED', payload: { zoom: next } });
  };

  const handleZoomOut = () => {
    const current = Math.round(zoom * 100) / 100;
    const prevStep = [...ZOOM_STEPS].reverse().find((s) => s < current - 0.02);
    const next = prevStep ? prevStep : Math.max(current - 0.2, 0.4);
    setZoom(next);
    bridge.postMessage({ type: 'ZOOM_CHANGED', payload: { zoom: next } });
  };

  const handleZoomChange = (nextZoom: number) => {
    setZoom(nextZoom);
    bridge.postMessage({ type: 'ZOOM_CHANGED', payload: { zoom: nextZoom } });
  };

  // Fullscreen toggle
  const handleToggleFullscreen = () => {
    if (!rootContainerRef.current) return;
    if (!document.fullscreenElement) {
      rootContainerRef.current.requestFullscreen().then(() => {
        setIsFullscreen(true);
        bridge.postMessage({ type: 'FULLSCREEN_CHANGED', payload: { isFullscreen: true } });
      });
    } else {
      document.exitFullscreen().then(() => {
        setIsFullscreen(false);
        bridge.postMessage({ type: 'FULLSCREEN_CHANGED', payload: { isFullscreen: false } });
      });
    }
  };

  // Share functionality with Web Share API and Clipboard Fallback
  const handleShare = async () => {
    const rawUrl = source?.url || (typeof window !== 'undefined' ? window.location.href : '');
    const shareUrl = rawUrl.startsWith('http')
      ? rawUrl
      : typeof window !== 'undefined'
      ? new URL(rawUrl, window.location.origin).href
      : rawUrl;
    const title = metadata?.title || metadata?.filename || source?.filename || 'Document';

    // 1. Post message to host bridge (Flutter or React container) so host can trigger native share
    bridge.postMessage({
      type: 'SHARE_DOCUMENT',
      payload: { url: shareUrl, title, filename: metadata?.filename || source?.filename },
    });

    // 2. Try Web Share API (File or URL)
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        if (source?.data && typeof File !== 'undefined') {
          const file = new File(
            [source.data as any],
            metadata?.filename || source?.filename || 'document.pdf',
            { type: 'application/pdf' }
          );
          if (navigator.canShare && navigator.canShare({ files: [file] })) {
            await navigator.share({
              files: [file],
              title,
            });
            return;
          }
        }

        if (shareUrl) {
          await navigator.share({
            title,
            text: `Read ${title} on DocView`,
            url: shareUrl,
          });
          return;
        }
      } catch (err: any) {
        if (err.name === 'AbortError') return; // User dismissed share dialog
        console.warn('[DocView] navigator.share error:', err);
      }
    }

    // 3. Fallback: Copy URL to clipboard
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(shareUrl);
        setShareToast('Document link copied to clipboard!');
        setTimeout(() => setShareToast(null), 3000);
        return;
      }
    } catch (_) {}

    // 4. Fallback: execCommand copy
    try {
      const textarea = document.createElement('textarea');
      textarea.value = shareUrl;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.focus();
      textarea.select();
      const success = document.execCommand('copy');
      document.body.removeChild(textarea);
      if (success) {
        setShareToast('Document link copied to clipboard!');
        setTimeout(() => setShareToast(null), 3000);
        return;
      }
    } catch (_) {}

    setShareToast(`Link: ${shareUrl}`);
    setTimeout(() => setShareToast(null), 5000);
  };

  // Open With External App (App Chooser / External Viewer — never Share sheet)
  const handleOpenWith = () => {
    const filename = metadata?.filename || source?.filename || 'document.pdf';
    const rawUrl = source?.url;
    const absoluteUrl = rawUrl
      ? rawUrl.startsWith('http')
        ? rawUrl
        : typeof window !== 'undefined'
        ? new URL(rawUrl, window.location.origin).href
        : rawUrl
      : undefined;

    // 1. Send bridge message so host app (e.g. Flutter mobile or React host) can launch native external app
    bridge.postMessage({
      type: 'OPEN_WITH',
      payload: {
        url: absoluteUrl,
        filename,
        mimeType: source?.mimeType || 'application/pdf',
        hasLocalData: Boolean(source?.data),
      },
    });

    // 2. On Android browsers with a remote/loopback HTTP(S) URL: trigger Android ACTION_VIEW intent chooser
    const isAndroid = typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent);
    if (isAndroid && absoluteUrl && /^https?:\/\//i.test(absoluteUrl)) {
      try {
        const urlObj = new URL(absoluteUrl);
        const scheme = urlObj.protocol.replace(':', '');
        const hostAndPath = `${urlObj.host}${urlObj.pathname}${urlObj.search}${urlObj.hash}`;
        const intentUrl = `intent://${hostAndPath}#Intent;scheme=${scheme};action=android.intent.action.VIEW;type=application/pdf;end`;
        const link = document.createElement('a');
        link.href = intentUrl;
        link.target = '_top';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        return;
      } catch (err) {
        console.warn('[DocView] Failed to construct Android intent URL:', err);
      }
    }

    // 3. Fallback: Open in external browser tab / system PDF handler
    if (absoluteUrl) {
      window.open(absoluteUrl, '_blank', 'noopener,noreferrer');
      setShareToast('Opening in external viewer...');
      setTimeout(() => setShareToast(null), 3000);
    } else if (source?.type === 'local_bytes' && source.data) {
      const blob = new Blob([source.data as any], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      window.open(url, '_blank');
      setShareToast('Opening PDF in new browser tab...');
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      setTimeout(() => setShareToast(null), 3000);
    }
  };

  // Back navigation action (notifies host app via bridge)
  const handleBack = useCallback(() => {
    bridge.postMessage({ type: 'NAVIGATE_BACK', payload: {} });
    if (!isEmbedded && typeof window !== 'undefined' && window.history.length > 1) {
      window.history.back();
    }
  }, [bridge, isEmbedded]);

  // Download action
  const handleDownload = () => {
    if (source?.url) {
      const link = document.createElement('a');
      link.href = source.url;
      link.download = source.filename || 'document.pdf';
      link.target = '_blank';
      link.click();
    } else if (source?.type === 'local_bytes' && source.data) {
      const blob = new Blob([source.data as any], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = source.filename || 'document.pdf';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    }
  };

  // Keyboard navigation shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === 'PageDown') {
        if (metadata) handlePageChange(currentPage + 1);
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        if (metadata) handlePageChange(currentPage - 1);
      } else if ((e.ctrlKey || e.metaKey) && (e.key === '+' || e.key === '=')) {
        e.preventDefault();
        handleZoomIn();
      } else if ((e.ctrlKey || e.metaKey) && e.key === '-') {
        e.preventDefault();
        handleZoomOut();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  });

  return (
    <div
      ref={rootContainerRef}
      className="flex flex-col w-full h-full min-h-screen bg-[#323639] dark:bg-[#1e1e1e] overflow-hidden select-none relative"
    >
      {/* Top Clean Toolbar */}
      <Toolbar
        title={metadata?.title || metadata?.filename || source?.filename}
        currentPage={currentPage}
        totalPages={metadata?.totalPages || 0}
        zoom={zoom}
        isFullscreen={isFullscreen}
        config={config}
        visible={navbarVisible}
        showBackButton={shouldShowBackButton}
        onBack={handleBack}
        onPageChange={handlePageChange}
        onZoomIn={handleZoomIn}
        onZoomOut={handleZoomOut}
        onToggleFullscreen={handleToggleFullscreen}
        onToggleComfort={() => setComfortOpen((prev) => !prev)}
        onShare={handleShare}
        onOpenWith={handleOpenWith}
        onDownload={config.allowDownload !== false ? handleDownload : undefined}
      />

      {/* Reading Comfort Popover (Sepia & Screen Dimmer) */}
      <ReadingComfortPopover
        isOpen={comfortOpen}
        sepiaPreset={sepiaPreset}
        dimmerOpacity={dimmerOpacity}
        onSelectPreset={setSepiaPreset}
        onChangeDimmer={setDimmerOpacity}
        onClose={() => setComfortOpen(false)}
      />

      {/* Share Toast Notification */}
      {shareToast && (
        <div className="absolute top-14 left-1/2 -translate-x-1/2 z-50 bg-blue-600 text-white text-xs px-4 py-2 rounded-full shadow-lg font-medium animate-in fade-in slide-in-from-top-2 duration-150">
          {shareToast}
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex overflow-hidden relative">
        {/* Collapsible Sidebar */}
        {metadata && (
          <Sidebar
            isOpen={sidebarOpen}
            metadata={metadata}
            currentPage={currentPage}
            searchMatches={[]}
            currentMatchIndex={0}
            activeTab="thumbnails"
            onTabChange={() => {}}
            onPageSelect={handlePageChange}
            onClose={() => setSidebarOpen(false)}
          />
        )}

        {/* Loading Progress State */}
        {isLoading && (
          <div className="flex-1 flex flex-col items-center justify-center p-6 bg-[#323639] dark:bg-[#1e1e1e] text-white">
            <div className="w-10 h-10 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mb-4" />
            <p className="text-sm font-medium text-gray-200">Loading document...</p>
            <div className="w-48 bg-gray-700 h-1.5 rounded-full mt-3 overflow-hidden">
              <div
                className="bg-blue-500 h-full transition-all duration-300"
                style={{ width: `${loadingProgress}%` }}
              />
            </div>
          </div>
        )}

        {/* Error State */}
        {error && (
          <div className="flex-1 flex flex-col items-center justify-center p-6 text-center text-white">
            <div className="w-12 h-12 bg-red-600/20 text-red-400 rounded-full flex items-center justify-center mb-3">
              ✕
            </div>
            <h3 className="text-base font-semibold text-red-400">Unable to display document</h3>
            <p className="text-xs text-gray-400 max-w-md mt-1">{error.message}</p>
            <button
              onClick={() => source && loadDocument(source)}
              className="mt-4 px-4 py-2 bg-blue-600 hover:bg-blue-500 rounded text-xs font-semibold"
            >
              Retry
            </button>
          </div>
        )}

        {/* Active Document Render Viewport with Warm Sepia & Dimmer overlays */}
        {!isLoading && !error && metadata && (
          <DocumentViewport
            adapter={adapter}
            metadata={metadata}
            currentPage={currentPage}
            zoom={zoom}
            scrollMode={scrollMode}
            sepiaPreset={sepiaPreset}
            dimmerOpacity={dimmerOpacity}
            onPageChange={handlePageChange}
            onZoomChange={handleZoomChange}
            onInitialFit={(fitScale) => {
              if (typeof initialConfig.initialZoom !== 'number') {
                setZoom(fitScale);
                bridge.postMessage({ type: 'ZOOM_CHANGED', payload: { zoom: fitScale } });
              }
            }}
            onScrollDirectionChange={(visible) => {
              setNavbarVisible(visible);
              if (!visible) setComfortOpen(false);
            }}
            onTapViewport={() => {
              setNavbarVisible((prev) => !prev);
            }}
          />
        )}

        {/* Standby / Empty State */}
        {!isLoading && !error && !metadata && (
          shouldShowEmptyState ? (
            <EmptyState
              onSelectSource={(newSource) => {
                setSource(newSource);
                loadDocument(newSource);
              }}
            />
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center p-6 bg-[#323639] dark:bg-[#1e1e1e] text-gray-400 select-none">
              <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin mb-3 opacity-60" />
              <span className="text-xs font-medium text-gray-300">Document viewer ready</span>
              <span className="text-[11px] text-gray-500 mt-1">Open a document using your application controls</span>
            </div>
          )
        )}
      </div>
    </div>
  );
};
