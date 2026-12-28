import type { NextConfig } from "next";
import createMDX from "@next/mdx";
import { ROOMS } from "./lib/hoops-lab/rooms";

const FOREVER = [
  { key: "Cache-Control", value: "public, max-age=31536000, immutable" },
];

const ARENA = "/arena/index.html";

const nextConfig: NextConfig = {
  async redirects() {
    return [
      {
        source: "/arena/index\\.html",
        destination: "/hoops-lab/play",
        permanent: false,
      },
    ];
  },
  async rewrites() {
    return [
      { source: "/hoops-lab/play", destination: ARENA },
      {
        source: `/hoops-lab/play/:room(${ROOMS.join("|")})`,
        destination: ARENA,
      },
    ];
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
