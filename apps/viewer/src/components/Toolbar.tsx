'use client';

import React from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Minimize2,
  Search,
  Download,
  Printer,
  Sidebar,
  Sun,
  Moon,
  Laptop,
  Maximize,
  Minimize,
} from 'lucide-react';
import { DocViewConfig, ViewerTheme, ZoomMode } from '@docview/viewer-bridge';

interface ToolbarProps {
  title?: string;
  currentPage: number;
  totalPages: number;
  zoom: number;
  zoomMode: ZoomMode;
  theme: ViewerTheme;
  isFullscreen: boolean;
  sidebarOpen: boolean;
  searchOpen: boolean;
  config: DocViewConfig;
  onPageChange: (page: number) => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onSetZoomMode: (mode: ZoomMode) => void;
  onToggleTheme: () => void;
  onToggleSidebar: () => void;
  onToggleSearch: () => void;
  onToggleFullscreen: () => void;
  onDownload?: () => void;
  onPrint?: () => void;
}

export const Toolbar: React.FC<ToolbarProps> = ({
  title,
  currentPage,
  totalPages,
  zoom,
  theme,
  isFullscreen,
  sidebarOpen,
  searchOpen,
  config,
  onPageChange,
  onZoomIn,
  onZoomOut,
  onSetZoomMode,
  onToggleTheme,
  onToggleSidebar,
  onToggleSearch,
  onToggleFullscreen,
  onDownload,
  onPrint,
}) => {
  if (config.showToolbar === false) return null;

  const zoomPercent = Math.round(zoom * 100);

  return (
    <header className="flex items-center justify-between h-12 px-3 bg-[#2a2d2e] dark:bg-[#1f2428] text-white border-b border-[#3e4446] select-none z-20 shrink-0 text-sm">
      {/* Left: Sidebar toggle & Title */}
      <div className="flex items-center space-x-2 overflow-hidden max-w-[30%]">
        {config.showSidebar !== false && (
          <button
            onClick={onToggleSidebar}
            title="Toggle Sidebar"
            className={`p-1.5 rounded hover:bg-[#3e4446] transition-colors ${
              sidebarOpen ? 'bg-[#3e4446] text-blue-400' : 'text-gray-300'
            }`}
          >
            <Sidebar size={18} />
          </button>
        )}
        <span
          className="truncate font-medium text-xs md:text-sm text-gray-200"
          title={title || 'Document'}
        >
          {title || 'Document'}
        </span>
      </div>

      {/* Center: Pagination & Zoom */}
      <div className="flex items-center space-x-1 sm:space-x-3">
        {/* Pagination */}
        <div className="flex items-center space-x-1 bg-[#1e2022] rounded px-1.5 py-0.5">
          <button
            disabled={currentPage <= 1}
            onClick={() => onPageChange(currentPage - 1)}
            title="Previous Page"
            className="p-1 rounded hover:bg-[#3e4446] disabled:opacity-30 disabled:hover:bg-transparent"
          >
            <ChevronLeft size={16} />
          </button>
          <div className="flex items-center text-xs">
            <input
              type="number"
              min={1}
              max={totalPages || 1}
              value={currentPage || 1}
              onChange={(e) => {
                const val = parseInt(e.target.value, 10);
                if (!isNaN(val) && val >= 1 && val <= totalPages) {
                  onPageChange(val);
                }
              }}
              className="w-10 text-center bg-transparent border-b border-gray-500 focus:border-blue-400 focus:outline-none text-white text-xs py-0.5"
            />
            <span className="text-gray-400 mx-1">/</span>
            <span className="text-gray-400">{totalPages || 1}</span>
          </div>
          <button
            disabled={currentPage >= totalPages}
            onClick={() => onPageChange(currentPage + 1)}
            title="Next Page"
            className="p-1 rounded hover:bg-[#3e4446] disabled:opacity-30 disabled:hover:bg-transparent"
          >
            <ChevronRight size={16} />
          </button>
        </div>

        {/* Zoom controls */}
        <div className="hidden sm:flex items-center space-x-1 bg-[#1e2022] rounded px-1.5 py-0.5">
          <button
            onClick={onZoomOut}
            title="Zoom Out"
            className="p-1 rounded hover:bg-[#3e4446]"
          >
            <ZoomOut size={16} />
          </button>
          <span className="text-xs text-gray-300 w-12 text-center">
            {zoomPercent}%
          </span>
          <button
            onClick={onZoomIn}
            title="Zoom In"
            className="p-1 rounded hover:bg-[#3e4446]"
          >
            <ZoomIn size={16} />
          </button>
        </div>

        {/* Fit Width / Fit Page */}
        <div className="hidden md:flex items-center space-x-1">
          <button
            onClick={() => onSetZoomMode('fit-width')}
            title="Fit Width"
            className="px-2 py-1 text-xs rounded hover:bg-[#3e4446] text-gray-300 hover:text-white"
          >
            Fit Width
          </button>
          <button
            onClick={() => onSetZoomMode('fit-page')}
            title="Fit Page"
            className="px-2 py-1 text-xs rounded hover:bg-[#3e4446] text-gray-300 hover:text-white"
          >
            Fit Page
          </button>
        </div>
      </div>

      {/* Right: Search, Theme, Download, Print, Fullscreen */}
      <div className="flex items-center space-x-1">
        <button
          onClick={onToggleSearch}
          title="Search Document (Ctrl+F)"
          className={`p-1.5 rounded hover:bg-[#3e4446] transition-colors ${
            searchOpen ? 'bg-[#3e4446] text-blue-400' : 'text-gray-300'
          }`}
        >
          <Search size={17} />
        </button>

        <button
          onClick={onToggleTheme}
          title={`Theme: ${theme}`}
          className="p-1.5 rounded hover:bg-[#3e4446] text-gray-300"
        >
          {theme === 'dark' ? (
            <Moon size={17} />
          ) : theme === 'light' ? (
            <Sun size={17} />
          ) : (
            <Laptop size={17} />
          )}
        </button>

        {config.allowPrint !== false && onPrint && (
          <button
            onClick={onPrint}
            title="Print Document"
            className="hidden sm:block p-1.5 rounded hover:bg-[#3e4446] text-gray-300"
          >
            <Printer size={17} />
          </button>
        )}

        {config.allowDownload !== false && onDownload && (
          <button
            onClick={onDownload}
            title="Download Document"
            className="hidden sm:block p-1.5 rounded hover:bg-[#3e4446] text-gray-300"
          >
            <Download size={17} />
          </button>
        )}

        {config.allowFullscreen !== false && (
          <button
            onClick={onToggleFullscreen}
            title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
            className="p-1.5 rounded hover:bg-[#3e4446] text-gray-300"
          >
            {isFullscreen ? <Minimize2 size={17} /> : <Maximize2 size={17} />}
          </button>
        )}
      </div>
    </header>
  );
};

