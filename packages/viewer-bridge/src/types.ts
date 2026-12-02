/**
 * Viewer Bridge Message Protocol Definitions
 */

export type DocumentSourceType = 'url' | 'local_bytes' | 'blob' | 'session';

export interface DocumentSource {
  type: DocumentSourceType;
  /** Remote URL or local server URL */
  url?: string;
  /** Base64 or binary data if small local file */
  data?: string | Uint8Array | ArrayBuffer;
  /** Session ID if using hosted session */
  sessionId?: string;
  /** Original filename */
  filename?: string;
  /** MIME type if known */
  mimeType?: string;
}

export type ViewerTheme = 'light' | 'dark' | 'system';
export type ViewerScrollMode = 'continuous' | 'single-page';
export type ZoomMode = number | 'fit-width' | 'fit-page';

export type SepiaPreset = 'default' | 'cream' | 'sepia' | 'parchment';

export const SEPIA_COLORS: Record<SepiaPreset, string> = {
  default: '#FFFFFF',
  cream: '#FAF3E0',
  sepia: '#F4ECD8',
  parchment: '#E6D5B8',
};

export interface DocViewConfig {
  theme?: ViewerTheme;
  showToolbar?: boolean;
  showSidebar?: boolean;
  showThumbnails?: boolean;
  allowDownload?: boolean;
  allowPrint?: boolean;
  allowFullscreen?: boolean;
  initialPage?: number;
  initialZoom?: ZoomMode;
  scrollMode?: ViewerScrollMode;
  showEmptyState?: boolean;
  embedded?: boolean;
  showBackButton?: boolean;
  sepiaPreset?: SepiaPreset;
  dimmerOpacity?: number;
}

// Inbound Messages: Host -> Viewer
export type InboundMessageType =
  | 'OPEN_DOCUMENT'
  | 'GO_TO_PAGE'
  | 'SET_ZOOM'
  | 'SET_THEME'
  | 'SEARCH_TEXT'
  | 'SET_SCROLL_MODE'
  | 'TRIGGER_DOWNLOAD'
  | 'TRIGGER_PRINT'
  | 'TRIGGER_FULLSCREEN';

export interface OpenDocumentPayload {
  source: DocumentSource;
  config?: DocViewConfig;
}

export interface GoToPagePayload {
  pageNumber: number;
}

export interface SetZoomPayload {
  zoom: ZoomMode;
}

export interface SetThemePayload {
  theme: ViewerTheme;
}

export interface SearchTextPayload {
  query: string;
  direction?: 'next' | 'prev';
  matchCase?: boolean;
}

export interface SetScrollModePayload {
  scrollMode: ViewerScrollMode;
}

export interface ViewerInboundMessage<T = any> {
  type: InboundMessageType;
  payload?: T;
  requestId?: string;
}

// Outbound Messages: Viewer -> Host
export type OutboundMessageType =
  | 'VIEWER_READY'
  | 'DOCUMENT_LOAD_START'
  | 'DOCUMENT_LOADED'
  | 'DOCUMENT_ERROR'
  | 'PAGE_CHANGED'
  | 'ZOOM_CHANGED'
  | 'SEARCH_RESULT'
  | 'FULLSCREEN_CHANGED'
  | 'THUMBNAILS_READY'
  | 'OUTLINE_READY'
  | 'SHARE_DOCUMENT'
  | 'OPEN_WITH'
  | 'NAVIGATE_BACK';

export interface DocumentLoadedPayload {
  totalPages: number;
  title?: string;
  filename?: string;
  fileSize?: number;
  isPasswordProtected?: boolean;
}

export interface DocumentErrorPayload {
  code: string;
  message: string;
  details?: unknown;
}

export interface PageChangedPayload {
  currentPage: number;
  totalPages: number;
}

export interface ZoomChangedPayload {
  zoom: number;
  mode?: ZoomMode;
}

export interface SearchResultPayload {
  query: string;
  currentMatch: number;
  totalMatches: number;
}

export interface FullscreenChangedPayload {
  isFullscreen: boolean;
}

export interface ShareDocumentPayload {
  url?: string;
  title?: string;
  filename?: string;
}

export interface OpenWithPayload {
  url?: string;
  filename?: string;
  mimeType?: string;
  hasLocalData?: boolean;
}

export interface ViewerOutboundMessage<T = any> {
  type: OutboundMessageType;
  payload?: T;
  timestamp?: number;
}

