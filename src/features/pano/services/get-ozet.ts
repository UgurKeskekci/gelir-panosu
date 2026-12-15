import "server-only";

import { readFile } from "node:fs/promises";
import { join } from "node:path";

import type { Ozet } from "../types";

// Your own data (npm run topla) wins; without it the bundled sample data opens, marked as such.
const KAYNAKLAR = [
  { yol: join(process.cwd(), "veri", "ozet.json"), ornek: false },
  { yol: join(process.cwd(), "ornek", "ozet.json"), ornek: true },
];

// The collector writes these files; the dashboard only reads them. Secrets never reach the page.
export async function getOzet(): Promise<Ozet | null> {
  for (const k of KAYNAKLAR) {
    try {
      const ozet = JSON.parse(
        await readFile(/* turbopackIgnore: true */ k.yol, "utf8"),
      ) as Ozet;
      return k.ornek ? { ...ozet, ornek: true } : ozet;
    } catch {
      // try the next one
    }
  }
  return null;
}
