import "server-only";

import { spawn } from "node:child_process";
import { join } from "node:path";

let calisan: Promise<{ tamam: boolean; cikti: string }> | null = null;

// Runs the collector once; concurrent callers share the same run.
export function yenile(): Promise<{ tamam: boolean; cikti: string }> {
  calisan ??= new Promise((coz) => {
    const is = spawn(
      process.execPath,
      [join(process.cwd(), "scripts", "topla", "index.mjs")],
      { cwd: process.cwd() },
    );
    let cikti = "";
    is.stdout.on("data", (p) => (cikti += p));
    is.stderr.on("data", (p) => (cikti += p));
    is.on("close", (kod) => {
      calisan = null;
      coz({ tamam: kod === 0, cikti: cikti.slice(-2000) });
    });
  });
  return calisan;
}
