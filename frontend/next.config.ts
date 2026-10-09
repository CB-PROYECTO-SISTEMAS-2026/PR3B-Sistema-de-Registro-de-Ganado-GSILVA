import { withSerwist } from "@serwist/turbopack";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactCompiler: true,
  images: {
    disableStaticImages: true,
  },
  turbopack: {},
};

export default withSerwist(nextConfig);
