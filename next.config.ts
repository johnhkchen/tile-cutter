import type { NextConfig } from "next";
import path from "path";

const nextConfig: NextConfig = {
  // Static export for client-only app
  output: 'export',

  // Disable image optimization for static export
  images: {
    unoptimized: true
  },

  // Add trailing slash for better static hosting compatibility
  trailingSlash: true,

  // Set turbopack root to current directory to avoid lockfile confusion
  turbopack: {
    root: path.resolve(__dirname),
  },
};

export default nextConfig;
