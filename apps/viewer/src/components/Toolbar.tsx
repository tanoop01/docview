'use client';

import React, { useState, useRef, useEffect } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Minimize2,
  Download,
  Share2,
  ExternalLink,
  Sliders,
  Sidebar,
  MoreVertical,
  Check,
} from 'lucide-react';
import { DocViewConfig, ZoomMode } from '@docview/viewer-bridge';

interface ToolbarProps {
  title?: string;
  currentPage: number;
  totalPages: number;
  zoom: number;
  zoomMode?: ZoomMode;
  isFullscreen: boolean;
  sidebarOpen: boolean;
  config: DocViewConfig;
  onPageChange: (page: number) => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onToggleSidebar: () => void;
  onToggleFullscreen: () => void;
  onToggleComfort: () => void;
  onShare: () => void;
  onOpenWith: () => void;
  onDownload?: () => void;
}

export const Toolbar: React.FC<ToolbarProps> = ({
  title,
  currentPage,
  totalPages,
  zoom,
  isFullscreen,
  sidebarOpen,
  config,
  onPageChange,
  onZoomIn,
  onZoomOut,
  onToggleSidebar,
  onToggleFullscreen,
  onToggleComfort,
  onShare,
  onOpenWith,
  onDownload,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  if (config.showToolbar === false) return null;

  const zoomPercent = Math.round(zoom * 100);

  // Close menu on click outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    if (menuOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [menuOpen]);

  return (
    <header className="flex items-center justify-between h-12 px-3 bg-[#2a2d2e] dark:bg-[#1f2428] text-white border-b border-[#3e4446] select-none z-30 shrink-0 text-sm relative">
      {/* Left: Document Title */}
      <div className="flex items-center space-x-2 overflow-hidden max-w-[32%]">
        <span
          className="truncate font-semibold text-xs md:text-sm text-gray-200"
          title={title || 'Document'}
        >
          {title || 'Document'}
        </span>
      </div>

      {/* Center: Pagination & Zoom Controls */}
      <div className="flex items-center space-x-1 sm:space-x-2">
        {/* Pagination */}
        <div className="flex items-center space-x-1 bg-[#1e2022] rounded px-1.5 py-0.5 border border-gray-700/50">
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
              className="w-10 text-center bg-transparent border-b border-gray-500 focus:border-blue-400 focus:outline-none text-white text-xs py-0.5 font-medium"
            />
            <span className="text-gray-400 mx-1">/</span>
            <span className="text-gray-400 font-medium">{totalPages || 1}</span>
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

        {/* Zoom Controls (Zoom In / 100% / Zoom Out) */}
        <div className="flex items-center space-x-1 bg-[#1e2022] rounded px-1.5 py-0.5 border border-gray-700/50">
          <button
            onClick={onZoomOut}
            title="Zoom Out"
            className="p-1 rounded hover:bg-[#3e4446] text-gray-300 hover:text-white"
          >
            <ZoomOut size={16} />
          </button>
          <span className="text-xs font-semibold text-gray-200 w-11 text-center">
            {zoomPercent}%
          </span>
          <button
            onClick={onZoomIn}
            title="Zoom In"
            className="p-1 rounded hover:bg-[#3e4446] text-gray-300 hover:text-white"
          >
            <ZoomIn size={16} />
          </button>
        </div>
      </div>

      {/* Right: Fullscreen Toggle & Dropdown Menu */}
      <div className="flex items-center space-x-1 relative" ref={menuRef}>
        {/* Fullscreen Toggle */}
        {config.allowFullscreen !== false && (
          <button
            onClick={onToggleFullscreen}
            title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
            className="p-1.5 rounded hover:bg-[#3e4446] text-gray-300 hover:text-white transition-colors"
          >
            {isFullscreen ? <Minimize2 size={17} /> : <Maximize2 size={17} />}
          </button>
        )}

        {/* Dropdown Menu Toggle (Holds all other options) */}
        <button
          onClick={() => setMenuOpen((prev) => !prev)}
          title="More Options"
          className={`p-1.5 rounded hover:bg-[#3e4446] transition-colors ${
            menuOpen ? 'bg-[#3e4446] text-blue-400' : 'text-gray-300 hover:text-white'
          }`}
        >
          <MoreVertical size={18} />
        </button>

        {/* Dropdown Menu Content */}
        {menuOpen && (
          <div className="absolute top-11 right-0 w-52 bg-[#252526] border border-[#454545] rounded-xl shadow-2xl py-1.5 z-50 text-xs text-gray-200 animate-in fade-in duration-100">
            {/* Reading Comfort (Sepia + Screen Dimmer) */}
            <button
              onClick={() => {
                setMenuOpen(false);
                onToggleComfort();
              }}
              className="w-full flex items-center space-x-2.5 px-3 py-2 hover:bg-[#33373b] text-left transition-colors"
            >
              <Sliders size={15} className="text-amber-400" />
              <span>Reading Comfort (Sepia)</span>
            </button>

            {/* Share */}
            <button
              onClick={() => {
                setMenuOpen(false);
                onShare();
              }}
              className="w-full flex items-center space-x-2.5 px-3 py-2 hover:bg-[#33373b] text-left transition-colors"
            >
              <Share2 size={15} className="text-blue-400" />
              <span>Share Document</span>
            </button>

            {/* Open With External Apps */}
            <button
              onClick={() => {
                setMenuOpen(false);
                onOpenWith();
              }}
              className="w-full flex items-center space-x-2.5 px-3 py-2 hover:bg-[#33373b] text-left transition-colors"
            >
              <ExternalLink size={15} className="text-emerald-400" />
              <span>Open With External App</span>
            </button>

            {/* Download */}
            {config.allowDownload !== false && onDownload && (
              <button
                onClick={() => {
                  setMenuOpen(false);
                  onDownload();
                }}
                className="w-full flex items-center space-x-2.5 px-3 py-2 hover:bg-[#33373b] text-left transition-colors"
              >
                <Download size={15} className="text-purple-400" />
                <span>Download File</span>
              </button>
            )}

            {/* Page Thumbnails Sidebar */}
            {config.showSidebar !== false && (
              <div className="pt-1 mt-1 border-t border-[#3e4446]">
                <button
                  onClick={() => {
                    setMenuOpen(false);
                    onToggleSidebar();
                  }}
                  className="w-full flex items-center justify-between px-3 py-2 hover:bg-[#33373b] text-left transition-colors"
                >
                  <div className="flex items-center space-x-2.5">
                    <Sidebar size={15} className="text-gray-400" />
                    <span>Page Thumbnails</span>
                  </div>
                  {sidebarOpen && <Check size={14} className="text-blue-400" />}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </header>
  );
};
