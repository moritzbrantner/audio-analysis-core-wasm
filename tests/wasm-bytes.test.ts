import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { pinnedCommit, repoRoot, UPSTREAM_REPOSITORY } from "./support/upstream";

test("the built package identifies the pinned Audio Analysis source", () => {
  const source = readFileSync(join(repoRoot, "pkg", "SOURCE"), "utf8").trim();
  expect(source).toBe(`${UPSTREAM_REPOSITORY}#${pinnedCommit()}`);
});

// Exercise the generated module in isolated processes so import caching and
// global API changes cannot hide a fallback or affect other package tests.
function decode(setup: string): Buffer {
  const result = Bun.spawnSync({
    cmd: [process.execPath, "-e", `
      ${setup}
      const { default: bytes } = await import("./pkg/wasm-bytes.js");
      if (!WebAssembly.validate(bytes)) throw new Error("invalid WASM");
      await Bun.write(Bun.stdout, bytes);
    `],
    cwd: repoRoot,
    stdout: "pipe",
    stderr: "pipe",
  });
  expect(result.exitCode, result.stderr.toString().slice(-800)).toBe(0);
  return result.stdout;
}

test("the built module decodes identical WASM with native base64 and the legacy fallback", () => {
  const native = decode("globalThis.atob = undefined;");
  const fallback = decode("Uint8Array.fromBase64 = undefined;");
  expect(native.equals(fallback)).toBe(true);
});
