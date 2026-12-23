import { defineConfig, type Plugin } from "vite";

const buildId = new Date().toISOString();

function emitVersionJsonPlugin(): Plugin {
  return {
    name: "emit-version-json",
    generateBundle() {
      this.emitFile({
        type: "asset",
        fileName: "version.json",
        source: JSON.stringify({ buildId }) + "\n"
      });
    }
  };
}

export default defineConfig({
  base: "./",
  define: {
    __APP_BUILD_ID__: JSON.stringify(buildId)
  },
  plugins: [emitVersionJsonPlugin()],
  build: {
    outDir: "dist",
    assetsInlineLimit: 4096
  }
});
