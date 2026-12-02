/** @type {import('next').NextConfig} */
const nextConfig = {
  // Static export so the prototype can be previewed without a server.
  output: 'export',
  // Relative asset paths let the exported site run from any folder or host path.
  assetPrefix: './',
  images: { unoptimized: true },
  reactStrictMode: true,
};
export default nextConfig;
