import { defineConfig } from "vite";
import { viteStaticCopy } from "vite-plugin-static-copy";
import { scramjetPath } from "@mercuryworkshop/scramjet/path";
import { controllerPath } from "@mercuryworkshop/scramjet-controller/path";

export default defineConfig({
  root: "public",
  publicDir: false,
  plugins: [
    viteStaticCopy({
      structured: false,
      targets: [
        { src: scramjetPath + "/*", dest: "scramjet" },
        { src: controllerPath + "/*", dest: "controller" }
      ]
    })
  ],
  build: {
    outDir: "../dist",
    emptyOutDir: true,
    sourcemap: false
  }
});
