import { spawnSync } from "node:child_process";
import { createSerwistRoute } from "@serwist/turbopack";

const revision =
  spawnSync("git", ["rev-parse", "HEAD"], { encoding: "utf-8" }).stdout?.trim() ||
  crypto.randomUUID();

export const { dynamic, dynamicParams, revalidate, generateStaticParams, GET } =
  createSerwistRoute({
    additionalPrecacheEntries: [
      { url: "/", revision },
      { url: "/login", revision },
      { url: "/signup", revision },
      { url: "/~offline", revision },
      { url: "/dashboard", revision },
      { url: "/animals", revision },
      { url: "/animals/new", revision },
      { url: "/animals/detail", revision },
      { url: "/animals/edit", revision },
      { url: "/corrales", revision },
      { url: "/activities", revision },
      { url: "/reports", revision },
      { url: "/settings", revision },
      { url: "/users", revision },
      { url: "/subscription", revision },
      { url: "/achievements", revision },
      { url: "/sync-status", revision },
      { url: "/onboarding", revision },
      { url: "/onboarding/corrales", revision },
    ],
    swSrc: "src/app/sw.ts",
    useNativeEsbuild: true,
  });
