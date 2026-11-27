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
  onInitialFit?: (fitScale: number) => void;
  onScrollDirectionChange?: (visible: boolean) => void;
  onTapViewport?: () => void;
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
  onInitialFit,
  onScrollDirectionChange,
  onTapViewport,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const isJumpingRef = useRef(false);
  const initialFitDoneRef = useRef(false);
  const baseFitScaleRef = useRef(1.0);
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;

  // Single tap vs Double tap debounce timer
  const tapTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Multi-touch pinch-to-zoom & double-tap state
  const touchStateRef = useRef<{
    initialDistance: number;
    initialZoom: number;
    startX: number;
    startY: number;
    hasMoved: boolean;
    lastTapTime: number;
    lastTapX: number;
    lastTapY: number;
  }>({
    initialDistance: 0,
    initialZoom: 1.0,
    startX: 0,
    startY: 0,
    hasMoved: false,
    lastTapTime: 0,
    lastTapX: 0,
    lastTapY: 0,
  });

  // Calculate Initial Page Fit to Screen Width
  useEffect(() => {
    if (!containerRef.current || !metadata?.dimensions?.[0] || initialFitDoneRef.current) return;

    const computeAndApplyFit = () => {
      const el = containerRef.current;
      if (!el || el.clientWidth === 0) return;
      const firstPage = metadata.dimensions[0];
      // Subtract 32px for comfortable padding (px-4 = 16px each side)
      const availableWidth = Math.max(el.clientWidth - 32, 200);
      const rawFit = availableWidth / firstPage.width;
      // Clamp fit scale between 0.35 and 2.0 and round nicely
      const fitScale = Math.round(Math.min(Math.max(rawFit, 0.35), 2.0) * 100) / 100;

      initialFitDoneRef.current = true;
      baseFitScaleRef.current = fitScale;
      onInitialFit?.(fitScale);
    };

    computeAndApplyFit();
    // Re-check after layout stabilization
    const timer = setTimeout(computeAndApplyFit, 80);
    return () => clearTimeout(timer);
  }, [metadata, onInitialFit]);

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

  // Scroll Direction Tracker (auto-hide navbar when scrolling down, show when scrolling up)
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    let lastScrollTop = el.scrollTop;

    const handleScroll = () => {
      const currentScrollTop = el.scrollTop;
      const diff = currentScrollTop - lastScrollTop;

      // When near the very top of document, always show navbar
      if (currentScrollTop <= 30) {
        onScrollDirectionChange?.(true);
      } else if (diff > 12) {
        // Scrolling down -> hide navbar
        onScrollDirectionChange?.(false);
      } else if (diff < -12) {
        // Scrolling up -> show navbar
        onScrollDirectionChange?.(true);
      }

      lastScrollTop = currentScrollTop;
    };

    el.addEventListener('scroll', handleScroll, { passive: true });
    return () => el.removeEventListener('scroll', handleScroll);
  }, [onScrollDirectionChange]);

  // Native non-passive Touch Handlers for Pinch-to-Zoom & Double-Tap Smart Zoom
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        // 2 fingers: Start pinch gesture
        if (tapTimerRef.current) {
          clearTimeout(tapTimerRef.current);
          tapTimerRef.current = null;
        }
        const t1 = e.touches[0];
        const t2 = e.touches[1];
        const dist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
        touchStateRef.current.initialDistance = dist;
        touchStateRef.current.initialZoom = zoomRef.current;
      } else if (e.touches.length === 1) {
        // 1 finger touch
        const t = e.touches[0];
        touchStateRef.current.startX = t.clientX;
        touchStateRef.current.startY = t.clientY;
        touchStateRef.current.hasMoved = false;
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 2 && touchStateRef.current.initialDistance > 10) {
        // Crucial: prevent default browser full-viewport zooming
        e.preventDefault();
        const t1 = e.touches[0];
        const t2 = e.touches[1];
        const currentDist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
        const ratio = currentDist / touchStateRef.current.initialDistance;
        const nextZoom = Math.min(Math.max(touchStateRef.current.initialZoom * ratio, 0.35), 3.0);
        onZoomChange(Math.round(nextZoom * 100) / 100);
      } else if (e.touches.length === 1) {
        const t = e.touches[0];
        const dist = Math.hypot(
          t.clientX - touchStateRef.current.startX,
          t.clientY - touchStateRef.current.startY
        );
        if (dist > 8) {
          touchStateRef.current.hasMoved = true;
        }
      }
    };

    const handleTouchEnd = (e: TouchEvent) => {
      if (e.touches.length < 2) {
        touchStateRef.current.initialDistance = 0;
      }

      // Check for tap / double tap only when finger lifted without scrolling
      if (e.touches.length === 0 && !touchStateRef.current.hasMoved) {
        const now = Date.now();
        const prev = touchStateRef.current;
        const timeDiff = now - prev.lastTapTime;
        const distDiff = Math.hypot(
          prev.startX - prev.lastTapX,
          prev.startY - prev.lastTapY
        );

        if (timeDiff > 40 && timeDiff < 360 && distDiff < 35) {
          // Double Tap Smart Zoom triggered!
          if (tapTimerRef.current) {
            clearTimeout(tapTimerRef.current);
            tapTimerRef.current = null;
          }
          touchStateRef.current.lastTapTime = 0;

          const baseFit = baseFitScaleRef.current || 1.0;
          if (zoomRef.current <= baseFit + 0.15) {
            // Zoom in comfortably (e.g. 1.8x base or 1.6)
            const targetZoom = Math.round(Math.max(baseFit * 1.8, 1.6) * 100) / 100;
            onZoomChange(targetZoom);
          } else {
            // Zoom back to screen fit
            onZoomChange(baseFit);
          }
        } else {
          // First tap: Wait briefly to differentiate single tap from double tap
          prev.lastTapTime = now;
          prev.lastTapX = prev.startX;
          prev.lastTapY = prev.startY;

          if (tapTimerRef.current) clearTimeout(tapTimerRef.current);
          tapTimerRef.current = setTimeout(() => {
            onTapViewport?.();
            tapTimerRef.current = null;
          }, 270);
        }
      }
    };

    el.addEventListener('touchstart', handleTouchStart, { passive: false });
    el.addEventListener('touchmove', handleTouchMove, { passive: false });
    el.addEventListener('touchend', handleTouchEnd);
    el.addEventListener('touchcancel', handleTouchEnd);

    return () => {
      el.removeEventListener('touchstart', handleTouchStart);
      el.removeEventListener('touchmove', handleTouchMove);
      el.removeEventListener('touchend', handleTouchEnd);
      el.removeEventListener('touchcancel', handleTouchEnd);
      if (tapTimerRef.current) clearTimeout(tapTimerRef.current);
    };
  }, [onZoomChange, onTapViewport]);

  // Support Ctrl + Wheel (or trackpad pinch gesture) to zoom
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const handleWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        const delta = e.deltaY < 0 ? 0.1 : -0.1;
        const nextZoom = Math.min(Math.max(Math.round((zoomRef.current + delta) * 100) / 100, 0.35), 3.0);
        onZoomChange(nextZoom);
      }
    };

    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleWheel);
  }, [onZoomChange]);

  const sepiaColor = SEPIA_COLORS[sepiaPreset] || '#FFFFFF';
  const showSepiaOverlay = sepiaPreset !== 'default';
  const showDimmerOverlay = dimmerOpacity > 0;

  return (
    <div className="relative flex-1 h-full w-full overflow-hidden">
      {/* Scrollable Document Container */}
      <div
        ref={containerRef}
        className="w-full h-full overflow-auto bg-[#525659] dark:bg-[#121314] flex flex-col items-center pt-16 pb-8 px-4 select-none touch-pan-x touch-pan-y"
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

      {/* Layer 1: Warm Sepia Filter via Multiply Blend Mode (Non-interactive touch pass-through) */}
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

      {/* Layer 2: Sub-Zero Brightness Dimmer (Solid Black Opacity Slider, Non-interactive touch pass-through) */}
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
