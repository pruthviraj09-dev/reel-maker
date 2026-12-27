import type { NextConfig } from "next";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

const config: NextConfig = {
  serverExternalPackages: ["playwright-core"],
  turbopack: { root: dirname(fileURLToPath(import.meta.url)) },
  devIndicators: false,
};
export default config;
