import { DocumentSource, DocViewConfig, ZoomMode, ViewerTheme, ViewerScrollMode } from '@docview/viewer-bridge';

export type SupportedFormat = 'pdf' | 'png' | 'jpg' | 'webp' | 'txt' | 'office' | 'unknown';

export interface PageDimension {
  pageNumber: number;
  width: number;
  height: number;
  aspectRatio: number;
}

export interface DocumentOutlineItem {
  title: string;
  pageNumber?: number;
  dest?: any;
  items?: DocumentOutlineItem[];
}

export interface SearchMatch {
  pageNumber: number;
  matchIndex: number;
  text: string;
}

export interface DocumentMetadata {
  format: SupportedFormat;
  filename: string;
  totalPages: number;
  dimensions: PageDimension[];
  title?: string;
  author?: string;
  fileSize?: number;
  outline?: DocumentOutlineItem[];
}

export interface ViewerState {
  source: DocumentSource | null;
  config: DocViewConfig;
  isLoading: boolean;
  loadingProgress: number; // 0 - 100
  error: { code: string; message: string } | null;
  metadata: DocumentMetadata | null;
  currentPage: number;
  zoom: number; // resolved float scale (e.g. 1.0 = 100%)
  zoomMode: ZoomMode;
  theme: ViewerTheme;
  scrollMode: ViewerScrollMode;
  isFullscreen: boolean;
  searchQuery: string;
  searchMatches: SearchMatch[];
  currentMatchIndex: number;
  sidebarOpen: boolean;
  activeSidebarTab: 'thumbnails' | 'outline' | 'search';
}

