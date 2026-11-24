'use client';

import React, { useRef, useEffect, useCallback } from 'react';
import { PdfDocumentAdapter, DocumentMetadata } from '@docview/viewer-core';
import { PdfPage } from './PdfPage';
import { ViewerScrollMode, SepiaPreset, SEPIA_COLORS } from '@docview/viewer-bridge';

interface DocumentViewportProps {
  adapter: PdfDocumentAdapter;
  metadata: DocumentMetadata;
  currentPage: number;
  zoom: number;
  scrollMode: ViewerScrollMode;
  sepiaPreset?: SepiaPreset;
  dimmerOpacity?: number;
  onPageChange: (page: number) => void;
  onZoomChange: (zoom: number) => void;
}

export const DocumentViewport: React.FC<DocumentViewportProps> = ({
  adapter,
  metadata,
  currentPage,
  zoom,
  scrollMode,
  sepiaPreset = 'default',
  dimmerOpacity = 0,
  onPageChange,
  onZoomChange,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const isJumpingRef = useRef(false);

  // Multi-touch pinch-to-zoom & double-tap state
  const touchStateRef = useRef<{
    initialDistance: number;
    initialZoom: number;
    lastTapTime: number;
    lastTapX: number;
    lastTapY: number;
  }>({
    initialDistance: 0,
    initialZoom: 1.0,
    lastTapTime: 0,
    lastTapX: 0,
    lastTapY: 0,
  });

  // Jump to specific page element when currentPage changes programmatically
  useEffect(() => {
    if (isJumpingRef.current) return;
    const targetEl = document.getElementById(`docview-page-${currentPage}`);
    if (targetEl && containerRef.current) {
      isJumpingRef.current = true;
      targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
      setTimeout(() => {
        isJumpingRef.current = false;
      }, 400);
    }
  }, [currentPage]);

  // Handle page visibility report from intersection observer
  const handlePageVisible = useCallback(
    (pageNumber: number) => {
      if (isJumpingRef.current) return;
      if (pageNumber !== currentPage) {
        onPageChange(pageNumber);
      }
    },
    [currentPage, onPageChange]
  );

  // Touch Handlers for Pinch-to-Zoom & Double-Tap Smart Zoom
  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2) {
      // 2 fingers: Start pinch-to-zoom
      const t1 = e.touches[0];
      const t2 = e.touches[1];
      const dist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
      touchStateRef.current.initialDistance = dist;
      touchStateRef.current.initialZoom = zoom;
    } else if (e.touches.length === 1) {
      // 1 finger: Check for double tap
      const touch = e.touches[0];
      const now = Date.now();
      const prev = touchStateRef.current;
      const timeDiff = now - prev.lastTapTime;
      const distDiff = Math.hypot(touch.clientX - prev.lastTapX, touch.clientY - prev.lastTapY);

      if (timeDiff < 300 && distDiff < 30) {
        // Double tap smart zoom toggle
        e.preventDefault();
        if (zoom <= 1.15) {
          onZoomChange(1.75); // Zoom in
        } else {
          onZoomChange(1.0); // Reset to 100%
        }
        touchStateRef.current.lastTapTime = 0;
      } else {
        touchStateRef.current.lastTapTime = now;
        touchStateRef.current.lastTapX = touch.clientX;
        touchStateRef.current.lastTapY = touch.clientY;
      }
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2 && touchStateRef.current.initialDistance > 0) {
      // Pinching in progress
      const t1 = e.touches[0];
      const t2 = e.touches[1];
      const currentDist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
      const ratio = currentDist / touchStateRef.current.initialDistance;
      const nextZoom = Math.min(Math.max(touchStateRef.current.initialZoom * ratio, 0.4), 3.0);
      onZoomChange(Math.round(nextZoom * 100) / 100);
    }
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length < 2) {
      touchStateRef.current.initialDistance = 0;
    }
  };

  // Support Ctrl + Wheel (or trackpad pinch gesture) to zoom
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const handleWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        const delta = e.deltaY < 0 ? 0.1 : -0.1;
        const nextZoom = Math.min(Math.max(Math.round((zoom + delta) * 100) / 100, 0.4), 3.0);
        onZoomChange(nextZoom);
      }
    };

    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleWheel);
  }, [zoom, onZoomChange]);

  const sepiaColor = SEPIA_COLORS[sepiaPreset] || '#FFFFFF';
  const showSepiaOverlay = sepiaPreset !== 'default';
  const showDimmerOverlay = dimmerOpacity > 0;

  return (
    <div className="relative flex-1 h-full w-full overflow-hidden">
      {/* Scrollable Document Container */}
      <div
        ref={containerRef}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        className="w-full h-full overflow-auto bg-[#525659] dark:bg-[#121314] flex flex-col items-center py-6 px-4 select-none touch-pan-x touch-pan-y"
      >
        {scrollMode === 'continuous' ? (
          // Continuous scroll: all pages listed vertically
          metadata.dimensions.map((dim) => (
            <PdfPage
              key={dim.pageNumber}
              pageNumber={dim.pageNumber}
              scale={zoom}
              dimension={dim}
              adapter={adapter}
              onVisible={handlePageVisible}
            />
          ))
        ) : (
          // Single-page mode
          metadata.dimensions[currentPage - 1] && (
            <PdfPage
              key={currentPage}
              pageNumber={currentPage}
              scale={zoom}
              dimension={metadata.dimensions[currentPage - 1]}
              adapter={adapter}
              onVisible={handlePageVisible}
            />
          )
        )}
      </div>

      {/* Layer 1: Warm Sepia Filter via Multiply Blend Mode */}
      {showSepiaOverlay && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 select-none transition-colors duration-200"
          style={{
            backgroundColor: sepiaColor,
            mixBlendMode: 'multiply',
          }}
        />
      )}

      {/* Layer 2: Sub-Zero Brightness Dimmer (Solid Black Opacity Slider) */}
      {showDimmerOverlay && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-20 select-none transition-opacity duration-150"
          style={{
            backgroundColor: '#000000',
            opacity: Math.min(Math.max(dimmerOpacity, 0), 0.65),
          }}
        />
      )}
    </div>
  );
};
