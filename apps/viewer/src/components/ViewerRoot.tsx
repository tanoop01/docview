'use client';

import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  DocumentSource,
  DocViewConfig,
  ViewerTheme,
  ViewerScrollMode,
  ZoomMode,
  ViewerBridge,
} from '@docview/viewer-bridge';
import {
  PdfDocumentAdapter,
  DocumentMetadata,
  SearchMatch,
  detectDocumentFormat,
} from '@docview/viewer-core';
import { Toolbar } from './Toolbar';
import { Sidebar } from './Sidebar';
import { DocumentViewport } from './DocumentViewport';
import { SearchOverlay } from './SearchOverlay';
import { EmptyState } from './EmptyState';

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
  const [theme, setTheme] = useState<ViewerTheme>(initialConfig.theme || 'dark');
  const [currentPage, setCurrentPage] = useState<number>(initialConfig.initialPage || 1);
  const [zoom, setZoom] = useState<number>(
    typeof initialConfig.initialZoom === 'number' ? initialConfig.initialZoom : 1.0
  );
  const [zoomMode, setZoomMode] = useState<ZoomMode>(initialConfig.initialZoom || 'fit-width');
  const [scrollMode, setScrollMode] = useState<ViewerScrollMode>(
    initialConfig.scrollMode || 'continuous'
  );
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(initialConfig.showSidebar !== false);
  const [sidebarTab, setSidebarTab] = useState<'thumbnails' | 'outline' | 'search'>('thumbnails');
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchMatches, setSearchMatches] = useState<SearchMatch[]>([]);
  const [currentMatchIndex, setCurrentMatchIndex] = useState(0);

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

  // Theme synchronization with HTML class
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
      root.classList.remove('light');
    } else if (theme === 'light') {
      root.classList.add('light');
      root.classList.remove('dark');
    } else {
      // System
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      if (prefersDark) {
        root.classList.add('dark');
        root.classList.remove('light');
      } else {
        root.classList.add('light');
        root.classList.remove('dark');
      }
    }
  }, [theme]);

  // Document loading routine
  const loadDocument = useCallback(
    async (docSource: DocumentSource) => {
      setIsLoading(true);
      setLoadingProgress(10);
      setError(null);
      setSearchMatches([]);
      setSearchQuery('');
      setSearchOpen(false);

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
          // If plain image or text format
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
    // Notify host that the viewer is ready to accept commands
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
      if (payload?.zoom) {
        if (typeof payload.zoom === 'number') {
          setZoom(payload.zoom);
          setZoomMode(payload.zoom);
        } else {
          setZoomMode(payload.zoom);
        }
      }
    });

    const unsubTheme = bridge.on('SET_THEME', (payload) => {
      if (payload?.theme) setTheme(payload.theme);
    });

    const unsubScroll = bridge.on('SET_SCROLL_MODE', (payload) => {
      if (payload?.scrollMode) setScrollMode(payload.scrollMode);
    });

    const unsubSearch = bridge.on('SEARCH_TEXT', (payload) => {
      if (payload?.query) {
        setSearchOpen(true);
        setSearchQuery(payload.query);
        adapter.searchText(payload.query).then((matches) => {
          setSearchMatches(matches);
          setCurrentMatchIndex(0);
          if (matches.length > 0) setCurrentPage(matches[0].pageNumber);
        });
      }
    });

    return () => {
      unsubOpen();
      unsubGoTo();
      unsubZoom();
      unsubTheme();
      unsubScroll();
      unsubSearch();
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
      const themeParam = params.get('theme') as ViewerTheme;
      const downloadParam = params.get('allowDownload');
      const printParam = params.get('allowPrint');
      const embeddedParam = params.get('embedded');
      const emptyStateParam = params.get('showEmptyState');

      if (themeParam) setTheme(themeParam);
      if (downloadParam !== null) {
        setConfig((prev) => ({ ...prev, allowDownload: downloadParam !== 'false' }));
      }
      if (printParam !== null) {
        setConfig((prev) => ({ ...prev, allowPrint: printParam !== 'false' }));
      }
      if (embeddedParam !== null) {
        setConfig((prev) => ({ ...prev, embedded: embeddedParam === 'true' }));
      }
      if (emptyStateParam !== null) {
        setConfig((prev) => ({ ...prev, showEmptyState: emptyStateParam === 'true' }));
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
        // Mode A: Session-based resolution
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

  // Handle zoom changes
  const handleZoomIn = () => {
    const next = Math.min(Math.round((zoom + 0.15) * 100) / 100, 3.0);
    setZoom(next);
    setZoomMode(next);
    bridge.postMessage({ type: 'ZOOM_CHANGED', payload: { zoom: next } });
  };

  const handleZoomOut = () => {
    const next = Math.max(Math.round((zoom - 0.15) * 100) / 100, 0.3);
    setZoom(next);
    setZoomMode(next);
    bridge.postMessage({ type: 'ZOOM_CHANGED', payload: { zoom: next } });
  };

  const handleSetZoomMode = (mode: ZoomMode) => {
    setZoomMode(mode);
    if (typeof mode === 'number') {
      setZoom(mode);
      bridge.postMessage({ type: 'ZOOM_CHANGED', payload: { zoom: mode } });
    }
  };

  // Search logic
  const handleSearchQueryChange = async (query: string) => {
    setSearchQuery(query);
    if (!query.trim()) {
      setSearchMatches([]);
      setCurrentMatchIndex(0);
      return;
    }
    const matches = await adapter.searchText(query);
    setSearchMatches(matches);
    setCurrentMatchIndex(0);
    if (matches.length > 0) {
      setCurrentPage(matches[0].pageNumber);
      if (sidebarOpen && sidebarTab !== 'search') {
        setSidebarTab('search');
      }
    }
    bridge.postMessage({
      type: 'SEARCH_RESULT',
      payload: { query, currentMatch: matches.length > 0 ? 1 : 0, totalMatches: matches.length },
    });
  };

  const handleNextMatch = () => {
    if (searchMatches.length === 0) return;
    const nextIdx = (currentMatchIndex + 1) % searchMatches.length;
    setCurrentMatchIndex(nextIdx);
    setCurrentPage(searchMatches[nextIdx].pageNumber);
  };

  const handlePrevMatch = () => {
    if (searchMatches.length === 0) return;
    const prevIdx = (currentMatchIndex - 1 + searchMatches.length) % searchMatches.length;
    setCurrentMatchIndex(prevIdx);
    setCurrentPage(searchMatches[prevIdx].pageNumber);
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

  // Keyboard navigation shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'f') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      } else if (e.key === 'ArrowRight' || e.key === 'PageDown') {
        if (!searchOpen && metadata) handlePageChange(currentPage + 1);
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        if (!searchOpen && metadata) handlePageChange(currentPage - 1);
      } else if ((e.ctrlKey || e.metaKey) && (e.key === '+' || e.key === '=')) {
        e.preventDefault();
        handleZoomIn();
      } else if ((e.ctrlKey || e.metaKey) && e.key === '-') {
        e.preventDefault();
        handleZoomOut();
      } else if (e.key === 'Escape') {
        setSearchOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  });

  // Download action
  const handleDownload = () => {
    if (source?.url) {
      const link = document.createElement('a');
      link.href = source.url;
      link.download = source.filename || 'document.pdf';
      link.target = '_blank';
      link.click();
    }
  };

  // Print action
  const handlePrint = () => {
    window.print();
  };

  return (
    <div
      ref={rootContainerRef}
      className="flex flex-col w-full h-full min-h-screen bg-[#323639] dark:bg-[#1e1e1e] overflow-hidden select-none"
    >
      {/* Top Navigation Toolbar */}
      <Toolbar
        title={metadata?.title || metadata?.filename || source?.filename}
        currentPage={currentPage}
        totalPages={metadata?.totalPages || 0}
        zoom={zoom}
        zoomMode={zoomMode}
        theme={theme}
        isFullscreen={isFullscreen}
        sidebarOpen={sidebarOpen}
        searchOpen={searchOpen}
        config={config}
        onPageChange={handlePageChange}
        onZoomIn={handleZoomIn}
        onZoomOut={handleZoomOut}
        onSetZoomMode={handleSetZoomMode}
        onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
        onToggleSidebar={() => setSidebarOpen((s) => !s)}
        onToggleSearch={() => setSearchOpen((s) => !s)}
        onToggleFullscreen={handleToggleFullscreen}
        onDownload={config.allowDownload !== false ? handleDownload : undefined}
        onPrint={config.allowPrint !== false ? handlePrint : undefined}
      />

      {/* Floating In-Document Search */}
      <SearchOverlay
        isOpen={searchOpen}
        query={searchQuery}
        matches={searchMatches}
        currentIndex={currentMatchIndex}
        onQueryChange={handleSearchQueryChange}
        onNextMatch={handleNextMatch}
        onPrevMatch={handlePrevMatch}
        onClose={() => setSearchOpen(false)}
      />

      {/* Main Content Area */}
      <div className="flex-1 flex overflow-hidden relative">
        {/* Collapsible Sidebar */}
        {metadata && (
          <Sidebar
            isOpen={sidebarOpen}
            metadata={metadata}
            currentPage={currentPage}
            searchMatches={searchMatches}
            currentMatchIndex={currentMatchIndex}
            activeTab={sidebarTab}
            onTabChange={setSidebarTab}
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

        {/* Active Document Render Viewport */}
        {!isLoading && !error && metadata && (
          <DocumentViewport
            adapter={adapter}
            metadata={metadata}
            currentPage={currentPage}
            zoom={zoom}
            zoomMode={zoomMode}
            scrollMode={scrollMode}
            onPageChange={handlePageChange}
            onCalculatedZoomChange={setZoom}
          />
        )}

        {/* Empty State when no document is active */}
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

