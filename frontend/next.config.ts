import type { NextConfig } from "next";
import path from "path";

const backendProxyTarget = process.env.BACKEND_PROXY_URL || "http://localhost:4000";

const nextConfig: NextConfig = {
  skipTrailingSlashRedirect: true,
  turbopack: {
    root: path.resolve(__dirname),
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: `${backendProxyTarget}/api/:path*`,
      },
      {
        source: "/socket.io/:path*",
        destination: `${backendProxyTarget}/socket.io/:path*`,
      },
      {
        source: "/socket.io",
        destination: `${backendProxyTarget}/socket.io/`,
      },
    ];
  },
};

export default nextConfig;
