import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  server: { port: 3000 },
  preview: { port: 4188, strictPort: true },
  resolve: { tsconfigPaths: true },
  plugins: [
    tanstackStart(),
    // TanStack's official Vite guide places the React plugin after Start.
    viteReact(),
  ],
});
