import bloodSolid from "blood-solidjs/vite";
import { defineConfig } from "vite";

// One stylesheet for all pages: they share nearly all of it.
export default defineConfig({ plugins: [bloodSolid()], build: { cssCodeSplit: false, assetsInlineLimit: 0 } });
