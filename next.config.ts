import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "m.media-amazon.com", pathname: "/**" },
      { protocol: "https", hostname: "jcpenney.scene7.com", pathname: "/**" },
      { protocol: "https", hostname: "i.imgur.com", pathname: "/**" },
      { protocol: "https", hostname: "img.lazcdn.com", pathname: "/**" },
      { protocol: "https", hostname: "placehold.co", pathname: "/**" },
      { protocol: "https", hostname: "ae01.alicdn.com", pathname: "/**" },
      { protocol: "https", hostname: "down-th.img.susercontent.com", pathname: "/**" },
      { protocol: "https", hostname: "th-test-11.slatic.net", pathname: "/**" },
      { protocol: "https", hostname: "th-live.slatic.net", pathname: "/**" },
      { protocol: "https", hostname: "cf.shopee.co.th", pathname: "/**" },
      { protocol: "https", hostname: "encrypted-tbn0.gstatic.com", pathname: "/**" },
      { protocol: "https", hostname: "encrypted-tbn1.gstatic.com", pathname: "/**" },
      { protocol: "https", hostname: "encrypted-tbn2.gstatic.com", pathname: "/**" },
      { protocol: "https", hostname: "encrypted-tbn3.gstatic.com", pathname: "/**" }
    ]
  },

  webpack: (config) => {
    config.resolve.extensionAlias = {
      ".js": [".js", ".jsx", ".ts", ".tsx"]
    };
    config.resolve.extensions.push(".js", ".jsx", ".ts", ".tsx");
    return config;
  },

  reactStrictMode: true,
  swcMinify: true,
  transpilePackages: ["@supabase/supabase-js"]
};

export default nextConfig;
