import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // A barrel of thousands of icon modules; only load the ones imported.
    optimizePackageImports: ["@hugeicons/core-free-icons"],
    // Pages carry no data of their own (the client queries hold it), so going
    // back to one visited in the last 5 minutes needn't ask the server again.
    staleTimes: { dynamic: 300 },
  },
};

export default nextConfig;
