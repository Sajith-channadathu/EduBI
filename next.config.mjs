/** @type {import('next').NextConfig} */
// Two build targets from one code base (deployment brief §2):
//   EDUBI_TARGET=static (default): static export for Bluehost and the preview. No server needed.
//   EDUBI_TARGET=local: full Next.js server for the Windows laptop, with API routes backed by PostgreSQL.
//     API route files are named route.local.ts so they only exist in the local build.
//   EDUBI_TARGET=local EDUBI_HOSTED=yes: the same server build for Railway, Docker Compose or a VPS (see Dockerfile).
const local = process.env.EDUBI_TARGET === 'local';
const nextConfig = {
  ...(local ? {} : { output: 'export', assetPrefix: './' }),
  // Separate build folders, so the local app can export a Bluehost package while it is running.
  distDir: local ? '.next' : '.next-static',
  env: { NEXT_PUBLIC_EDUBI_MODE: local ? 'local' : 'static', NEXT_PUBLIC_EDUBI_PAID_APIS: local && process.env.EDUBI_PAID_APIS === 'approved' ? 'approved' : '', NEXT_PUBLIC_EDUBI_HOSTED: local && process.env.EDUBI_HOSTED === 'yes' ? 'yes' : '' },
  pageExtensions: local ? ['local.ts', 'tsx', 'ts'] : ['tsx', 'ts'],
  images: { unoptimized: true },
  reactStrictMode: true,
};
export default nextConfig;
