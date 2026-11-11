'use client';

import React, { useEffect, useRef, useState } from 'react';
import { PdfDocumentAdapter, PageDimension } from '@docview/viewer-core';

interface PdfPageProps {
  pageNumber: number;
  scale: number;
  dimension: PageDimension;
  adapter: PdfDocumentAdapter;
  onVisible?: (pageNumber: number) => void;
}

export const PdfPage: React.FC<PdfPageProps> = ({
  pageNumber,
  scale,
  dimension,
  adapter,
  onVisible,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const textLayerRef = useRef<HTMLDivElement>(null);
  const [isVisible, setIsVisible] = useState(false);
  const [isRendered, setIsRendered] = useState(false);

  // Scaled dimensions
  const width = Math.round(dimension.width * scale);
  const height = Math.round(dimension.height * scale);

  // IntersectionObserver for lazy rendering and memory management
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const [entry] = entries;
        if (entry.isIntersecting) {
          setIsVisible(true);
          onVisible?.(pageNumber);
        } else {
          // Offscreen: we can keep rendered or unload canvas if memory is constrained
          if (entry.intersectionRatio === 0) {
            setIsVisible(false);
          }
        }
      },
      { rootMargin: '300px 0px 300px 0px', threshold: 0.01 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [pageNumber, onVisible]);

  // Trigger render when visible or scale changes
  useEffect(() => {
    if (!isVisible || !canvasRef.current) return;

    let isMounted = true;
    setIsRendered(false);

    adapter
      .renderPage({
        pageNumber,
        scale,
        canvas: canvasRef.current,
        textLayerContainer: textLayerRef.current,
      })
      .then(() => {
        if (isMounted) setIsRendered(true);
      })
      .catch((err) => {
        if (isMounted && err?.name !== 'RenderingCancelledException') {
          console.error(`[DocView] Error rendering page ${pageNumber}:`, err);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [adapter, pageNumber, scale, isVisible]);

  return (
    <div
      ref={containerRef}
      id={`docview-page-${pageNumber}`}
      data-page-number={pageNumber}
      style={{
        width: `${width}px`,
        height: `${height}px`,
        minWidth: `${width}px`,
        minHeight: `${height}px`,
      }}
      className="relative mb-6 shadow-xl bg-white transition-[width,height] duration-75 select-none"
    >
      <canvas
        ref={canvasRef}
        className={`w-full h-full block ${isRendered ? 'opacity-100' : 'opacity-20'} transition-opacity`}
      />
      <div ref={textLayerRef} className="textLayer" />

      {/* Loading Skeleton if not yet rendered */}
      {!isRendered && (
        <div className="absolute inset-0 flex items-center justify-center bg-gray-50/50 dark:bg-gray-800/50">
          <div className="flex flex-col items-center space-y-2">
            <div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
            <span className="text-xs text-gray-500">Page {pageNumber}</span>
          </div>
        </div>
      )}
    </div>
  );
};

