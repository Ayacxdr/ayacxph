import { defineConfig, triggers } from "cf/config";

// A normal or test deploy can never attach the real domain.
export default defineConfig(({ mode }) => {
  const live = mode === "live";
  return {
    worker: {
      name: live ? "ayacxph" : "ayacxph-prueba",
      compatibilityDate: "2026-12-17",
      workersDev: !live,
      previewUrls: false,
      assets: { notFoundHandling: "none", runWorkerFirst: false },
      // Keep Pages as the DNS origin. The www redirect belongs to the zone.
      triggers: live ? [triggers.fetch({ pattern: "ayacxph.com/*", zone: "ayacxph.com" })] : [],
    },
  };
});
