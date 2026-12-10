import { readFileSync } from "node:fs";
import { defineConfig } from "vitest/config";

/**
 * Tests only. Convex Auth hashes passwords in WebAssembly and imports the `.wasm` file
 * expecting a compiled `WebAssembly.Module`, which is what Convex's own bundler hands it.
 * Do the same here so the in-memory backend can create and check passwords.
 */
const wasmAsModule = {
  name: "wasm-as-module",
  enforce: "pre" as const,
  load(id: string) {
    if (!id.endsWith(".wasm")) return null;
    const base64 = readFileSync(id).toString("base64");
    return `export default new WebAssembly.Module(Uint8Array.from(atob(${JSON.stringify(base64)}), (c) => c.charCodeAt(0)));`;
  },
};

export default defineConfig({
  plugins: [wasmAsModule],
  test: {
    // Let the loader above see the package's `.wasm` import instead of handing it to Node.
    server: { deps: { inline: ["password-hash-wasm"] } },
  },
});
