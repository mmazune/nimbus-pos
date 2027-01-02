/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // S0 part 6 (V3-87): the app is plain files in out/, opened from any folder server or from the
  // machine itself; no page is made on a server. The API address is read while it runs (nimbus.json).
  output: "export",
  // A second build folder, so a build never writes under a running server's files (e2e/s0 probes).
  distDir: process.env.NIMBUS_DIST_DIR || ".next",
  // Each icon from its own file with only the weights the app draws (scripts/phosphor-lite.mjs):
  // the package's files carry six weights each, which weighed on every first page (Done-when 9).
  modularizeImports: {
    "@phosphor-icons/react": {
      transform: "@/lib/phosphor-lite/{{member}}",
      skipDefaultConversion: true,
    },
  },
};

export default nextConfig;
