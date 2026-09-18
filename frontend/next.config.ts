import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactCompiler: true,
  images: {
    disableStaticImages: true,
  },
  turbopack: {},
};

export default nextConfig;
