/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  transpilePackages: ['@docview/viewer-bridge', '@docview/viewer-core'],
  webpack: (config) => {
    // Resolve canvas as false for client-side PDF.js
    config.resolve.alias.canvas = false;
    config.resolve.alias.encoding = false;
    return config;
  },
};

export default nextConfig;

