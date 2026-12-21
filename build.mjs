import { build } from "esbuild";
import { cp, rm, readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
const files = [
  "index.html",
  "about.html",
  "contact.html",
  "services.html",
  "icons/mark.svg",
  "js/jsqr.js",
  "js/qrcode.js",
  "js/theme.js",
  "js/site.js",
  "manifest.webmanifest",
  "icons/icon-192.png",
  "icons/icon-512.png",
];
await rm("dist", { recursive: true, force: true });
for (const file of files) await cp(file, "dist/" + file);
await build({
  entryPoints: ["src/main.jsx"],
  bundle: true,
  banner: {
    js:
      "/*! " +
      (await readFile("node_modules/lucide-react/LICENSE", "utf8")) +
      " */",
    css:
      "/*! " +
      (await readFile(
        "node_modules/@fontsource-variable/plus-jakarta-sans/LICENSE",
        "utf8",
      )) +
      " */",
  },
  jsx: "automatic",
  loader: { ".woff2": "dataurl" },
  minify: true,
  target: "es2020",
  outfile: "dist/js/pay.js",
});
const hash = createHash("sha256");
for (const file of [...files, "js/pay.js", "js/pay.css"])
  hash.update(await readFile("dist/" + file));
const worker = await readFile("sw.js", "utf8");
await writeFile(
  "dist/sw.js",
  worker.replace("BUILD_ID", hash.update(worker).digest("hex").slice(0, 16)),
);
