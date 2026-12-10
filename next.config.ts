import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  redirects() {
    // The 3D world moved from /explore to the homepage; keep old links working.
    return [{ source: "/explore", destination: "/", permanent: true }];
  },
};

export default nextConfig;
