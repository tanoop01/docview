'use client';

import React, { useRef, useEffect, useCallback } from 'react';
import { PdfDocumentAdapter, DocumentMetadata } from '@docview/viewer-core';
import { PdfPage } from './PdfPage';
import { ViewerScrollMode, ZoomMode } from '@docview/viewer-bridge';

interface DocumentViewportProps {
  adapter: PdfDocumentAdapter;
  metadata: DocumentMetadata;
  currentPage: number;
  zoom: number;
  zoomMode: ZoomMode;
  scrollMode: ViewerScrollMode;
  onPageChange: (page: number) => void;
  onCalculatedZoomChange?: (zoom: number) => void;
}

export const DocumentViewport: React.FC<DocumentViewportProps> = ({
  adapter,
  metadata,
  currentPage,
  zoom,
  zoomMode,
  scrollMode,
  onPageChange,
  onCalculatedZoomChange,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const isJumpingRef = useRef(false);

  // Recalculate zoom when zoomMode is 'fit-width' or 'fit-page'
  const updateFitZoom = useCallback(() => {
    if (!containerRef.current || !metadata.dimensions[0]) return;
    const containerWidth = containerRef.current.clientWidth - 48; // padding
    const containerHeight = containerRef.current.clientHeight - 48;
    const firstPage = metadata.dimensions[0];

    if (zoomMode === 'fit-width') {
      const calculated = Math.min(Math.max(containerWidth / firstPage.width, 0.25), 3.0);
      onCalculatedZoomChange?.(calculated);
    } else if (zoomMode === 'fit-page') {
      const scaleW = containerWidth / firstPage.width;
      const scaleH = containerHeight / firstPage.height;
      const calculated = Math.min(Math.max(Math.min(scaleW, scaleH), 0.25), 3.0);
      onCalculatedZoomChange?.(calculated);
    }
  }, [metadata, zoomMode, onCalculatedZoomChange]);

  useEffect(() => {
    updateFitZoom();
    window.addEventListener('resize', updateFitZoom);
    return () => window.removeEventListener('resize', updateFitZoom);
  }, [updateFitZoom]);

  // Jump to specific page element when currentPage changes programmatically
  useEffect(() => {
    if (isJumpingRef.current) return;
    const targetEl = document.getElementById(`docview-page-${currentPage}`);
    if (targetEl && containerRef.current) {
      isJumpingRef.current = true;
      targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
      setTimeout(() => {
        isJumpingRef.current = false;
      }, 500);
    }
  }, [currentPage]);

  // Handle page visibility report
  const handlePageVisible = useCallback(
    (pageNumber: number) => {
      if (isJumpingRef.current) return;
      if (pageNumber !== currentPage) {
        onPageChange(pageNumber);
      }
    },
    [currentPage, onPageChange]
  );

  return (
    <div
      ref={containerRef}
      className="flex-1 h-full overflow-auto bg-[#525659] dark:bg-[#121314] flex flex-col items-center py-6 px-4 select-none"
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
        // Single-page mode: only current page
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
  );
};

