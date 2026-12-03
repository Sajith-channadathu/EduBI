/** @type {import('next').NextConfig} */
// Two build targets from one code base (deployment brief §2):
//   EDUBI_TARGET=static (default): static export for Bluehost and the preview. No server needed.
//   EDUBI_TARGET=local: full Next.js server for the Windows laptop, with API routes backed by PostgreSQL.
//     API route files are named route.local.ts so they only exist in the local build.
const local = process.env.EDUBI_TARGET === 'local';
const nextConfig = {
  ...(local ? {} : { output: 'export', assetPrefix: './' }),
  pageExtensions: local ? ['local.ts', 'tsx', 'ts'] : ['tsx', 'ts'],
  images: { unoptimized: true },
  reactStrictMode: true,
};
export default nextConfig;
