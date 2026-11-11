'use client';

import dynamic from 'next/dynamic';

// Load ViewerRoot dynamically to disable SSR because PDF.js interacts with browser DOM and Canvas
const ViewerRoot = dynamic(
  () => import('../components/ViewerRoot').then((mod) => mod.ViewerRoot),
  {
    ssr: false,
    loading: () => (
      <div className="w-screen h-screen flex items-center justify-center bg-[#1e1e1e] text-white">
        <div className="flex flex-col items-center space-y-3">
          <div className="w-8 h-8 border-3 border-blue-500 border-t-transparent rounded-full animate-spin" />
          <span className="text-xs text-gray-400">Initializing DocView...</span>
        </div>
      </div>
    ),
  }
);

export default function HomePage() {
  return <ViewerRoot />;
}

