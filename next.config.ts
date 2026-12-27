import type { NextConfig } from "next";
import createMDX from "@next/mdx";

const FOREVER = [
  { key: "Cache-Control", value: "public, max-age=31536000, immutable" },
];

const nextConfig: NextConfig = {
  async rewrites() {
    return [{ source: "/hoops-lab/play", destination: "/arena/index.html" }];
  },
  async headers() {
    return [
      {
        source: "/arena/assets/:path*",
        has: [{ type: "query", key: "v" }],
        headers: FOREVER,
      },
      { source: "/arena/vendor/:path*", headers: FOREVER },
      { source: "/arena/fonts/:path*", headers: FOREVER },
    ];
  },
};

const withMDX = createMDX({
  options: {
    // Plugins are passed by name so they work under Turbopack.
    remarkPlugins: ["remark-gfm"],
  },
});

export default withMDX(nextConfig);
