// Shared helpers for the collector. Secrets are read from gizli/ (never committed) and never written to veri/.
import { createPrivateKey, sign } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const KOK = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
export const VERI = process.env.PANO_VERI_DIZIN ?? join(KOK, "veri");

// PANO_BITIS=YYYY-MM-DD freezes "now" to 09:00 Istanbul that day: every range ends there and nothing
// after it is fetched. Used for fixed-date previews (npm run onizleme); unset means the real now.
export const BITIS = process.env.PANO_BITIS
  ? new Date(`${process.env.PANO_BITIS}T06:00:00Z`)
  : null;
export const simdi = () => BITIS ?? new Date();
export const GIZLI = process.env.GELIR_PANOSU_GIZLI ?? join(KOK, "gizli");
export const AYAR_YOLU = join(KOK, "pano.config.json");

export const GUN_SAYISI = 120;

export function gizliOku(ad) {
  const yol = join(GIZLI, ad);
  if (!existsSync(yol)) throw new Error(`gizli/${ad} bulunamadı`);
  return readFileSync(yol, "utf8").trim();
}

// pano.config.json, written by `npm run kurulum`. A missing section means that source is skipped.
export function ayarlar() {
  if (!existsSync(AYAR_YOLU))
    throw new Error(
      "pano.config.json yok. Önce `npm run kurulum` çalıştırın ya da örnek veriyle `npm run dev` açın.",
    );
  return JSON.parse(readFileSync(AYAR_YOLU, "utf8"));
}

export const SAAT_DILIMI = existsSync(AYAR_YOLU)
  ? (JSON.parse(readFileSync(AYAR_YOLU, "utf8")).saatDilimi ??
    "Europe/Istanbul")
  : "Europe/Istanbul";

export function jsonOku(yol, yedek) {
  return existsSync(yol) ? JSON.parse(readFileSync(yol, "utf8")) : yedek;
}

export function yaz(yol, icerik) {
  mkdirSync(dirname(yol), { recursive: true });
  writeFileSync(
    yol,
    typeof icerik === "string" ? icerik : JSON.stringify(icerik),
  );
}

export function bekle(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

// YYYY-MM-DD in the given IANA zone
export function gunAdi(tarih, zone = SAAT_DILIMI) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(tarih);
}

export function gunler(adet, bitis = simdi()) {
  const liste = [];
  for (let i = adet - 1; i >= 0; i--)
    liste.push(gunAdi(new Date(bitis.getTime() - i * 86400000)));
  return liste;
}

// fetch with retry on network errors and 429/5xx
export async function istek(url, secenek = {}, deneme = 4) {
  for (let d = 0; ; d++) {
    try {
      const r = await fetch(url, secenek);
      if ((r.status === 429 || r.status >= 500) && d < deneme) {
        await bekle(4000 * (d + 1));
        continue;
      }
      return r;
    } catch (e) {
      if (d >= deneme) throw e;
      await bekle(3000 * (d + 1));
    }
  }
}

export async function jsonIstek(url, secenek) {
  const r = await istek(url, secenek);
  const metin = await r.text();
  if (!r.ok)
    throw new Error(`${r.status} ${url.split("?")[0]} ${metin.slice(0, 300)}`);
  return metin ? JSON.parse(metin) : null;
}

// App Store Connect ES256 JWT
export function ascJeton(keyId, issuer, anahtarYolu) {
  const b64 = (x) =>
    Buffer.from(typeof x === "string" ? x : JSON.stringify(x)).toString(
      "base64url",
    );
  const bas = b64({ alg: "ES256", kid: keyId, typ: "JWT" });
  const simdi = Math.floor(Date.now() / 1000);
  const yuk = b64({
    iss: issuer,
    iat: simdi,
    exp: simdi + 1100,
    aud: "appstoreconnect-v1",
  });
  const imza = sign("sha256", Buffer.from(`${bas}.${yuk}`), {
    key: createPrivateKey(readFileSync(anahtarYolu)),
    dsaEncoding: "ieee-p1363",
  });
  return `${bas}.${yuk}.${imza.toString("base64url")}`;
}

// run async tasks with a concurrency limit
export async function sinirli(isler, limit) {
  const sonuc = new Array(isler.length);
  let i = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, isler.length) }, async () => {
      while (i < isler.length) {
        const n = i++;
        sonuc[n] = await isler[n]();
      }
    }),
  );
  return sonuc;
}
