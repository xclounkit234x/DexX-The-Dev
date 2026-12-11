import { defineConfig } from "vite";
import { viteStaticCopy } from "vite-plugin-static-copy";
import { scramjetPath } from "@mercuryworkshop/scramjet/path";
import { controllerPath } from "@mercuryworkshop/scramjet-controller/path";
import { fileURLToPath } from "node:url";

export default defineConfig({
  root: "public",
  publicDir: false,
  plugins: [
    viteStaticCopy({
      structured: false,
      targets: [
        { src: scramjetPath + "/*", dest: "scramjet" },
        { src: controllerPath + "/*", dest: "controller" },
        { src: fileURLToPath(new URL("./public/sw.js", import.meta.url)), dest: "." },
        { src: fileURLToPath(new URL("./public/404.html", import.meta.url)), dest: "." },
        { src: fileURLToPath(new URL("./public/favicon.ico", import.meta.url)), dest: "." }
      ]
    })
  ],
  build: {
    outDir: "../dist",
    emptyOutDir: true,
    sourcemap: false
  }
});
