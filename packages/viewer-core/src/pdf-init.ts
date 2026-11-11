import * as pdfjsLib from 'pdfjs-dist';

let isWorkerConfigured = false;

/**
 * Configure PDF.js GlobalWorkerOptions safely across Hosted Next.js, static bundle, and WebView
 */
export function configurePdfJsWorker(customWorkerSrc?: string): void {
  if (isWorkerConfigured && !customWorkerSrc) return;

  if (typeof window !== 'undefined') {
    if (customWorkerSrc) {
      pdfjsLib.GlobalWorkerOptions.workerSrc = customWorkerSrc;
      isWorkerConfigured = true;
      return;
    }

    // Default to relative public path or CDN fallback with matching version
    const version = pdfjsLib.version || '3.11.174';
    const isLocalOrEmbedded =
      window.location.protocol === 'file:' ||
      window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1';

    if (isLocalOrEmbedded) {
      // In local/embedded builds, look for worker in static assets
      pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.js';
    } else {
      // Hosted fallback using reliable cdnjs
      pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${version}/pdf.worker.min.js`;
    }

    isWorkerConfigured = true;
  }
}

export { pdfjsLib };

