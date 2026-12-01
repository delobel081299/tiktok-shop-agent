import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

function tsxFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? tsxFiles(p) : p.endsWith(".tsx") ? [p] : [];
  });
}

describe("French UI copy", () => {
  // mantine-datatable falls back to an English « No records », present in the page even when rows exist.
  it("gives every DataTable a French noRecordsText", () => {
    const missing = tsxFiles("src").filter((f) => {
      const src = readFileSync(f, "utf8");
      const tables = src.match(/<DataTable[\s<>]/g)?.length ?? 0;
      const texts = src.match(/noRecordsText=/g)?.length ?? 0;
      return texts < tables;
    });
    expect(missing).toEqual([]);
  });
});
