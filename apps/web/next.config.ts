import path from "node:path";
import type { NextConfig } from "next";

// Standalone output is needed for the Docker image. Windows without symlink
// privileges cannot build it, so local builds skip it and use `next start`.
const standalone = process.env.NEXT_OUTPUT === "standalone";

const nextConfig: NextConfig = {
  ...(standalone ? { output: "standalone" as const } : {}),
  outputFileTracingRoot: path.resolve(process.cwd(), "../.."),
  poweredByHeader: false,
};

export default nextConfig;
