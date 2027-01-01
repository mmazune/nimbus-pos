/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // S0 part 6 (V3-87): the app is plain files in out/, opened from any folder server or from the
  // machine itself; no page is made on a server. The API address is read while it runs (nimbus.json).
  output: "export",
  // A second build folder, so a build never writes under a running server's files (e2e/s0 probes).
  distDir: process.env.NIMBUS_DIST_DIR || ".next",
  modularizeImports: {
    "@phosphor-icons/react": {
      transform: "@phosphor-icons/react/dist/ssr/{{member}}",
      skipDefaultConversion: true,
    },
  },
};

export default nextConfig;
