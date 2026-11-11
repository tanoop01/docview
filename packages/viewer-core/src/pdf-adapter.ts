import { configurePdfJsWorker, pdfjsLib } from './pdf-init';
import { DocumentMetadata, PageDimension, DocumentOutlineItem, SearchMatch } from './types';
import { DocumentSource } from '@docview/viewer-bridge';

export interface RenderPageOptions {
  pageNumber: number;
  scale: number;
  canvas: HTMLCanvasElement;
  textLayerContainer?: HTMLElement | null;
  onProgress?: (percent: number) => void;
}

export class PdfDocumentAdapter {
  private pdfDoc: any = null;
  private currentRenderTasks: Map<number, any> = new Map();

  constructor() {
    configurePdfJsWorker();
  }

  /**
   * Load PDF document from various DocumentSource types
   */
  public async load(source: DocumentSource, onProgress?: (percent: number) => void): Promise<DocumentMetadata> {
    this.destroy(); // Cancel prior rendering tasks and release memory

    let loadingTask: any;

    if (source.type === 'local_bytes' && source.data) {
      let data: Uint8Array;
      const rawData = source.data as any;
      if (typeof rawData === 'string') {
        data = Uint8Array.from(atob(rawData), (c) => c.charCodeAt(0));
      } else if (rawData instanceof Uint8Array) {
        data = rawData;
      } else if (rawData instanceof ArrayBuffer) {
        data = new Uint8Array(rawData);
      } else if (ArrayBuffer.isView(rawData)) {
        data = new Uint8Array(rawData.buffer, rawData.byteOffset, rawData.byteLength);
      } else if (typeof rawData === 'object' && rawData !== null) {
        data = new Uint8Array(Object.values(rawData));
      } else {
        throw new Error('Unsupported binary data type for local_bytes');
      }

      loadingTask = pdfjsLib.getDocument({
        data,
        cMapUrl: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/cmaps/',
        cMapPacked: true,
      });
    } else if (source.url) {
      loadingTask = pdfjsLib.getDocument({
        url: source.url,
        withCredentials: false,
        cMapUrl: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/cmaps/',
        cMapPacked: true,
      });
    } else {
      throw new Error('Invalid document source: Neither URL nor local bytes provided');
    }

    if (onProgress) {
      loadingTask.onProgress = (progressData: { loaded: number; total: number }) => {
        if (progressData.total > 0) {
          const pct = Math.round((progressData.loaded / progressData.total) * 100);
          onProgress(pct);
        }
      };
    }

    this.pdfDoc = await loadingTask.promise;
    const totalPages = this.pdfDoc.numPages;

    // Fetch page dimensions for all pages (or inspect page 1)
    const dimensions: PageDimension[] = [];
    for (let i = 1; i <= totalPages; i++) {
      const page = await this.pdfDoc.getPage(i);
      const viewport = page.getViewport({ scale: 1.0 });
      dimensions.push({
        pageNumber: i,
        width: viewport.width,
        height: viewport.height,
        aspectRatio: viewport.width / viewport.height,
      });
    }

    // Extract outline / bookmarks if present
    let outline: DocumentOutlineItem[] | undefined;
    try {
      const rawOutline = await this.pdfDoc.getOutline();
      if (rawOutline && rawOutline.length > 0) {
        outline = await this.processOutline(rawOutline);
      }
    } catch {
      // Outline is optional
    }

    // Extract title / metadata
    let title = source.filename;
    let author: string | undefined;
    try {
      const meta = await this.pdfDoc.getMetadata();
      if (meta?.info?.Title) title = meta.info.Title;
      if (meta?.info?.Author) author = meta.info.Author;
    } catch {
      // Info is optional
    }

    return {
      format: 'pdf',
      filename: source.filename || 'document.pdf',
      totalPages,
      dimensions,
      title,
      author,
      outline,
    };
  }

  private async processOutline(items: any[]): Promise<DocumentOutlineItem[]> {
    const result: DocumentOutlineItem[] = [];
    for (const item of items) {
      let pageNumber: number | undefined;
      if (item.dest) {
        try {
          const dest = typeof item.dest === 'string' ? await this.pdfDoc.getDestination(item.dest) : item.dest;
          if (dest && dest[0]) {
            const pageIndex = await this.pdfDoc.getPageIndex(dest[0]);
            pageNumber = pageIndex + 1;
          }
        } catch {
          // Dest lookup may fail
        }
      }
      result.push({
        title: item.title,
        pageNumber,
        dest: item.dest,
        items: item.items && item.items.length > 0 ? await this.processOutline(item.items) : undefined,
      });
    }
    return result;
  }

  /**
   * Render a specific page onto an HTML5 canvas and textLayerContainer
   */
  public async renderPage(options: RenderPageOptions): Promise<void> {
    if (!this.pdfDoc) return;
    const { pageNumber, scale, canvas, textLayerContainer } = options;

    // Cancel existing render task for this page if one is underway
    if (this.currentRenderTasks.has(pageNumber)) {
      try {
        this.currentRenderTasks.get(pageNumber).cancel();
      } catch {
        // Task cancel
      }
      this.currentRenderTasks.delete(pageNumber);
    }

    const page = await this.pdfDoc.getPage(pageNumber);
    const pixelRatio = window.devicePixelRatio || 1;
    const viewport = page.getViewport({ scale: scale * pixelRatio });

    const context = canvas.getContext('2d');
    if (!context) return;

    canvas.width = viewport.width;
    canvas.height = viewport.height;
    canvas.style.width = `${viewport.width / pixelRatio}px`;
    canvas.style.height = `${viewport.height / pixelRatio}px`;

    const renderContext = {
      canvasContext: context,
      viewport: viewport,
    };

    const renderTask = page.render(renderContext);
    this.currentRenderTasks.set(pageNumber, renderTask);

    try {
      await renderTask.promise;
    } catch (err: any) {
      if (err?.name === 'RenderingCancelledException') {
        return; // Normal cancellation
      }
      throw err;
    } finally {
      this.currentRenderTasks.delete(pageNumber);
    }

    // Render Text Layer for text selection and search
    if (textLayerContainer) {
      textLayerContainer.innerHTML = '';
      textLayerContainer.style.width = `${viewport.width / pixelRatio}px`;
      textLayerContainer.style.height = `${viewport.height / pixelRatio}px`;

      try {
        const textContent = await page.getTextContent();
        const displayViewport = page.getViewport({ scale });
        await (pdfjsLib as any).renderTextLayer({
          textContentSource: textContent,
          container: textLayerContainer,
          viewport: displayViewport,
          textDivs: [],
        }).promise;
      } catch {
        // Text layer is optional
      }
    }
  }

  /**
   * Search full-text across the document
   */
  public async searchText(query: string, matchCase = false): Promise<SearchMatch[]> {
    if (!this.pdfDoc || !query || query.trim().length === 0) return [];
    const cleanQuery = matchCase ? query : query.toLowerCase();
    const matches: SearchMatch[] = [];

    for (let pageNum = 1; pageNum <= this.pdfDoc.numPages; pageNum++) {
      const page = await this.pdfDoc.getPage(pageNum);
      const textContent = await page.getTextContent();
      const pageText = textContent.items.map((item: any) => item.str).join(' ');
      const targetText = matchCase ? pageText : pageText.toLowerCase();

      let startIndex = 0;
      let matchIdx = 0;
      while ((startIndex = targetText.indexOf(cleanQuery, startIndex)) !== -1) {
        matches.push({
          pageNumber: pageNum,
          matchIndex: matchIdx++,
          text: pageText.substring(Math.max(0, startIndex - 20), Math.min(pageText.length, startIndex + query.length + 20)),
        });
        startIndex += cleanQuery.length;
      }
    }

    return matches;
  }

  public destroy(): void {
    this.currentRenderTasks.forEach((task) => {
      try {
        task.cancel();
      } catch {
        // Ignore
      }
    });
    this.currentRenderTasks.clear();

    if (this.pdfDoc) {
      try {
        this.pdfDoc.destroy();
      } catch {
        // Ignore
      }
      this.pdfDoc = null;
    }
  }
}

