import {
  DocViewConfig,
  DocumentLoadedPayload,
  DocumentErrorPayload,
  PageChangedPayload,
  ZoomChangedPayload,
  ShareDocumentPayload,
  OpenWithPayload,
  ZoomMode,
  ViewerTheme,
} from '@docview/viewer-bridge';

export type DocViewSource =
  | string // URL or Blob URL
  | File
  | Blob
  | { sessionId: string; hostedUrl?: string };

export interface DocViewProps {
  /** Document source: remote URL, File, Blob, or session object */
  source: DocViewSource;
  /** Host URL for hosted viewer mode. Defaults to http://localhost:3000 */
  hostedUrl?: string;
  /** Custom filename override */
  filename?: string;
  /** Theme preference: light, dark, system */
  theme?: ViewerTheme;
  /** Custom CSS class for the wrapper container */
  className?: string;
  /** Inline styles for the wrapper container */
  style?: React.CSSProperties;
  /** Allow downloading the document */
  allowDownload?: boolean;
  /** Allow printing the document */
  allowPrint?: boolean;
  /** Allow entering fullscreen */
  allowFullscreen?: boolean;
  /** Initial page index */
  initialPage?: number;
  /** Initial zoom mode */
  initialZoom?: ZoomMode;
  /** Show top toolbar */
  showToolbar?: boolean;
  /** Show sidebar (thumbnails/outline) */
  showSidebar?: boolean;
  /** Show back button in the viewer navbar */
  showBackButton?: boolean;

  // Event Callbacks
  onDocumentLoaded?: (info: DocumentLoadedPayload) => void;
  onPageChanged?: (pageInfo: PageChangedPayload) => void;
  onZoomChanged?: (zoomInfo: ZoomChangedPayload) => void;
  onError?: (error: DocumentErrorPayload) => void;
  onShare?: (info: ShareDocumentPayload) => void;
  onOpenWith?: (info: OpenWithPayload) => void;
  onBack?: () => void;
  onReady?: () => void;
}

export interface DocViewRef {
  goToPage: (pageNumber: number) => void;
  setZoom: (zoom: ZoomMode) => void;
  setTheme: (theme: ViewerTheme) => void;
  searchText: (query: string, direction?: 'next' | 'prev') => void;
  download: () => void;
  print: () => void;
}
