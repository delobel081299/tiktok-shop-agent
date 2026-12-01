import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const SRC = path.resolve(import.meta.dirname, "../src");
const WRAPPER = path.join(SRC, "components/data-table.tsx");

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return sourceFiles(p);
    return /\.(ts|tsx)$/.test(e.name) ? [p] : [];
  });
}

describe("French interface", () => {
  // mantine-datatable falls back to English ("No records", "Select all records", "Next page"…);
  // src/components/data-table.tsx supplies French defaults, so tables must come from there.
  it("imports tables from the localized wrapper, never from mantine-datatable directly", () => {
    const offenders = sourceFiles(SRC)
      .filter((f) => f !== WRAPPER)
      .filter((f) => /from\s+["']mantine-datatable["']/.test(readFileSync(f, "utf8")))
      .map((f) => path.relative(SRC, f));
    expect(offenders).toEqual([]);
  });
});
