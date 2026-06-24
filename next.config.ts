import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Standalone output produces a minimal server bundle for the Docker image.
  output: "standalone",
  experimental: {
    // Allow receipt uploads through Server Actions (default limit is 1 MB).
    serverActions: { bodySizeLimit: "12mb" },
  },
};

export default nextConfig;
