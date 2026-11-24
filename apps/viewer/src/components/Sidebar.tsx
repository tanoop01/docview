'use client';

import React from 'react';
import { Layers, Bookmark, Search, X } from 'lucide-react';
import { DocumentMetadata, DocumentOutlineItem, SearchMatch } from '@docview/viewer-core';

interface SidebarProps {
  isOpen: boolean;
  metadata: DocumentMetadata | null;
  currentPage: number;
  searchMatches: SearchMatch[];
  currentMatchIndex: number;
  activeTab: 'thumbnails' | 'outline' | 'search';
  onTabChange: (tab: 'thumbnails' | 'outline' | 'search') => void;
  onPageSelect: (pageNumber: number) => void;
  onClose: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  isOpen,
  metadata,
  currentPage,
  searchMatches,
  currentMatchIndex,
  activeTab,
  onTabChange,
  onPageSelect,
  onClose,
}) => {
  if (!isOpen) return null;

  return (
    <aside className="w-64 md:w-72 h-full bg-[#252526] dark:bg-[#181a1b] text-gray-200 border-r border-[#333333] flex flex-col shrink-0 z-10 transition-all select-none">
      {/* Tabs header */}
      <div className="flex items-center justify-between border-b border-[#333333] px-2 py-1 bg-[#1e1e1e]">
        <div className="flex space-x-1">
          <button
            onClick={() => onTabChange('thumbnails')}
            className={`p-2 rounded flex items-center space-x-1 text-xs ${
              activeTab === 'thumbnails' ? 'bg-[#333333] text-blue-400' : 'text-gray-400 hover:text-white'
            }`}
            title="Thumbnails"
          >
            <Layers size={15} />
            <span className="hidden sm:inline">Pages</span>
          </button>

          {metadata?.outline && metadata.outline.length > 0 && (
            <button
              onClick={() => onTabChange('outline')}
              className={`p-2 rounded flex items-center space-x-1 text-xs ${
                activeTab === 'outline' ? 'bg-[#333333] text-blue-400' : 'text-gray-400 hover:text-white'
              }`}
              title="Bookmarks / Outline"
            >
              <Bookmark size={15} />
              <span className="hidden sm:inline">Outline</span>
            </button>
          )}

          {searchMatches.length > 0 && (
            <button
              onClick={() => onTabChange('search')}
              className={`p-2 rounded flex items-center space-x-1 text-xs ${
                activeTab === 'search' ? 'bg-[#333333] text-blue-400' : 'text-gray-400 hover:text-white'
              }`}
              title="Search Results"
            >
              <Search size={15} />
              <span>{searchMatches.length}</span>
            </button>
          )}
        </div>

        <button
          onClick={onClose}
          className="p-1 text-gray-400 hover:text-white rounded hover:bg-[#333333]"
          title="Close sidebar"
        >
          <X size={16} />
        </button>
      </div>

      {/* Tab contents */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {/* Thumbnails tab (1 page per row, stacked vertically) */}
        {activeTab === 'thumbnails' && (
          <div className="flex flex-col items-center gap-4 py-1">
            {Array.from({ length: metadata?.totalPages || 0 }, (_, i) => i + 1).map((pageNum) => (
              <div
                key={pageNum}
                onClick={() => onPageSelect(pageNum)}
                className={`w-4/5 max-w-[200px] cursor-pointer rounded-lg border-2 p-2 text-center transition-all shadow-md ${
                  currentPage === pageNum
                    ? 'border-blue-500 bg-[#2d3748]'
                    : 'border-transparent hover:border-gray-500 bg-[#1e1e1e]'
                }`}
              >
                <div className="w-full aspect-[1/1.414] bg-white text-gray-900 rounded flex items-center justify-center text-sm font-semibold shadow-inner border border-gray-200">
                  Page {pageNum}
                </div>
                <span className={`text-xs mt-1.5 block font-medium ${currentPage === pageNum ? 'text-blue-400' : 'text-gray-400'}`}>
                  Page {pageNum}
                </span>
              </div>
            ))}
          </div>
        )}

        {/* Outline / Bookmarks tab */}
        {activeTab === 'outline' && metadata?.outline && (
          <OutlineList items={metadata.outline} onSelect={onPageSelect} />
        )}

        {/* Search results tab */}
        {activeTab === 'search' && (
          <div className="space-y-2">
            <div className="text-xs text-gray-400 mb-2">
              Found {searchMatches.length} match{searchMatches.length === 1 ? '' : 'es'}
            </div>
            {searchMatches.map((m, idx) => (
              <div
                key={idx}
                onClick={() => onPageSelect(m.pageNumber)}
                className={`p-2 rounded text-xs cursor-pointer border ${
                  idx === currentMatchIndex
                    ? 'border-blue-500 bg-[#2d3748]'
                    : 'border-gray-700 hover:bg-[#2d3139]'
                }`}
              >
                <div className="font-semibold text-blue-400 mb-0.5">Page {m.pageNumber}</div>
                <div className="text-gray-300 line-clamp-2">...{m.text}...</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </aside>
  );
};

const OutlineList: React.FC<{
  items: DocumentOutlineItem[];
  onSelect: (pageNumber: number) => void;
}> = ({ items, onSelect }) => {
  return (
    <ul className="space-y-1 text-xs">
      {items.map((item, idx) => (
        <li key={idx}>
          <div
            onClick={() => item.pageNumber && onSelect(item.pageNumber)}
            className={`p-1.5 rounded hover:bg-[#333333] text-gray-300 hover:text-white flex justify-between items-center ${
              item.pageNumber ? 'cursor-pointer' : 'cursor-default'
            }`}
          >
            <span className="truncate pr-2">{item.title}</span>
            {item.pageNumber && <span className="text-[10px] text-gray-500">p.{item.pageNumber}</span>}
          </div>
          {item.items && item.items.length > 0 && (
            <div className="pl-3 border-l border-gray-700 ml-1">
              <OutlineList items={item.items} onSelect={onSelect} />
            </div>
          )}
        </li>
      ))}
    </ul>
  );
};

