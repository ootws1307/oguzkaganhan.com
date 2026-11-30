import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  outputFileTracingRoot: path.join(import.meta.dirname, "../.."),
  transpilePackages: ["@repo/content", "@repo/db"],
  experimental: {
    // Files go to /api/media; server actions carry only paths, but keep room
    // for form payloads with long Markdown.
    serverActions: { bodySizeLimit: "2mb" },
  },
};

export default nextConfig;
