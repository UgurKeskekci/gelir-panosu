// Fixed-date preview: collects your real data as it stood on the morning of a given day, drops anything
// from that day on, and builds a deployable copy of the app in onizleme/site with that snapshot as its
// only data. Nothing in it refreshes. Secrets and pano.config.json are not copied.
//   npm run onizleme -- 2026-12-12
//   then: cd onizleme/site && npx vercel deploy   (a preview URL, not production)
import { spawnSync } from "node:child_process";
import {
  cpSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const KOK = join(dirname(fileURLToPath(import.meta.url)), "..");
const gun = process.argv[2];
if (!/^\d{4}-\d{2}-\d{2}$/.test(gun ?? "")) {
  console.error("kullanım: npm run onizleme -- YYYY-AA-GG");
  process.exit(1);
}

const DIZIN = join(KOK, "onizleme");
const VERI = join(DIZIN, "veri");
const SITE = join(DIZIN, "site");

// 1) collect into onizleme/veri with "now" frozen to that morning
const sonuc = spawnSync(
  process.execPath,
  [join(KOK, "scripts", "topla", "index.mjs")],
  {
    stdio: "inherit",
    env: { ...process.env, PANO_BITIS: gun, PANO_VERI_DIZIN: VERI },
  },
);
if (sonuc.status !== 0) process.exit(sonuc.status ?? 1);

// 2) keep only complete days before that morning
const ozet = JSON.parse(readFileSync(join(VERI, "ozet.json"), "utf8"));
const once = (t) => t < gun;
const k = ozet.kaynaklar;
if (k.asc) k.asc.satirlar = k.asc.satirlar.filter((s) => once(s[0]));
if (k.admob) k.admob.satirlar = k.admob.satirlar.filter((s) => once(s[0]));
for (const rc of Object.values(k.revenuecat ?? {}))
  rc.gunluk = Object.fromEntries(
    Object.entries(rc.gunluk).filter(([t]) => once(t)),
  );
for (const ph of Object.values(k.posthog ?? {}))
  ph.gunluk = Object.fromEntries(
    Object.entries(ph.gunluk).filter(([t]) => once(t)),
  );
const tarih = new Intl.DateTimeFormat("tr-TR", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
}).format(new Date(`${gun}T12:00:00Z`));
ozet.sabit = {
  not: `Sabit önizleme: veriler ${tarih} sabahı alınmış gibi donduruldu. Bu sayfa kendini yenilemez.`,
};

// 3) deployable copy: app sources + this snapshot as veri/ozet.json
rmSync(SITE, { recursive: true, force: true });
mkdirSync(SITE, { recursive: true });
for (const ad of [
  "src",
  "public",
  "ornek",
  "package.json",
  "package-lock.json",
  "next.config.ts",
  "tsconfig.json",
  "eslint.config.mjs",
  "postcss.config.mjs",
])
  try {
    cpSync(join(KOK, ad), join(SITE, ad), { recursive: true });
  } catch {
    // optional file
  }
mkdirSync(join(SITE, "veri"), { recursive: true });
writeFileSync(join(SITE, "veri", "ozet.json"), JSON.stringify(ozet));
console.log(`\nhazır: ${SITE}\nveri: ${gun} sabahı, dünle biten günler`);
