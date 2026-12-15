// App Store Connect: daily sales summary (downloads, redownloads, updates, in-app units by country),
// analytics reports (installs/deletions, sessions, store impressions) once an Admin opened the report requests,
// and the public lookup API for rating and current version release date.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";

import {
  GIZLI,
  VERI,
  ascJeton,
  gunler,
  istek,
  jsonIstek,
  jsonOku,
  sinirli,
  yaz,
} from "./ortak.mjs";

import { AYAR, OYUNLAR } from "./oyunlar.mjs";

const ASC = AYAR.appStoreConnect ?? {};
const KEY_ID = ASC.anahtarKimligi;
const ISSUER = ASC.issuerId;
const VENDOR = ASC.vendorNumarasi;
export const ascAyarli = () => Boolean(KEY_ID && ISSUER && VENDOR);
const ANAHTAR = join(GIZLI, `AuthKey_${KEY_ID}.p8`);
const HAM = join(VERI, "ham", "asc");

const jeton = () => ascJeton(KEY_ID, ISSUER, ANAHTAR);
const api = (yol) =>
  jsonIstek(
    yol.startsWith("http")
      ? yol
      : `https://api.appstoreconnect.apple.com${yol}`,
    {
      headers: { Authorization: `Bearer ${jeton()}` },
    },
  );

// Product Type Identifier -> kind. Free/paid app download, redownload, update, in-app purchase.
function tur(kod) {
  const k = kod.replace(/^F/, "").replace(/[FT]$/, "");
  if (k === "1") return "indirme";
  if (k === "3") return "yenidenIndirme";
  if (k === "7") return "guncelleme";
  if (/^IA|^FI/.test(kod)) return "iap";
  return null;
}

async function satisGunu(tarih, bugunlerdenMi) {
  const yol = join(HAM, "satis", `${tarih}.tsv`);
  if (existsSync(yol) && !bugunlerdenMi) return readFileSync(yol, "utf8");
  const url =
    `https://api.appstoreconnect.apple.com/v1/salesReports?filter[frequency]=DAILY&filter[reportType]=SALES` +
    `&filter[reportSubType]=SUMMARY&filter[vendorNumber]=${VENDOR}&filter[reportDate]=${tarih}&filter[version]=1_1`;
  const r = await istek(url, {
    headers: { Authorization: `Bearer ${jeton()}` },
  });
  if (r.status === 404) {
    // no sales that day, or the report is not ready yet (only cache once it is surely final)
    if (!bugunlerdenMi) yaz(yol, "");
    return "";
  }
  if (!r.ok) throw new Error(`salesReports ${tarih} ${r.status}`);
  const metin = gunzipSync(Buffer.from(await r.arrayBuffer())).toString("utf8");
  yaz(yol, metin);
  return metin;
}

function tsv(metin) {
  const satirlar = metin.split("\n").filter((s) => s.trim());
  if (!satirlar.length) return [];
  const bas = satirlar[0].split("\t").map((s) => s.trim());
  return satirlar.slice(1).map((s) => {
    const h = s.split("\t");
    return Object.fromEntries(bas.map((b, i) => [b, (h[i] ?? "").trim()]));
  });
}

// rows: [tarih, appleId, ulke, tur, adet]
export async function satislar(gunSayisi) {
  const liste = gunler(gunSayisi + 2).slice(0, -1); // up to yesterday
  const sonUc = new Set(liste.slice(-3));
  const metinler = await sinirli(
    liste.map((t) => () => satisGunu(t, sonUc.has(t))),
    4,
  );
  const skuUygulama = {};
  const ham = [];
  liste.forEach((t, i) => {
    for (const s of tsv(metinler[i])) {
      ham.push({ t, s });
      if (!s["Parent Identifier"]) skuUygulama[s.SKU] = s["Apple Identifier"];
    }
  });
  const satirlar = [];
  for (const { t, s } of ham) {
    const k = tur(s["Product Type Identifier"]);
    if (!k) continue;
    const app =
      k === "iap" ? skuUygulama[s["Parent Identifier"]] : s["Apple Identifier"];
    if (!app) continue;
    satirlar.push([t, app, s["Country Code"], k, Number(s.Units) || 0]);
  }
  return { satirlar, sonGun: liste.at(-1) };
}

// Analytics Reports API. Needs a one-time ONGOING request per app made with an Admin key
// (scripts/asc-talep.mjs). After that this Sales key can list and download the reports.
const RAPORLAR = {
  "App Store Installation and Deletion Standard": "kurulum",
  "App Sessions Standard": "oturum",
  "App Store Discovery and Engagement Standard": "kesif",
};

function sayi(s, ...adlar) {
  for (const a of adlar)
    if (s[a] !== undefined && s[a] !== "") return Number(s[a]) || 0;
  return 0;
}

export async function analitik(appleId) {
  const istekler = (await api(`/v1/apps/${appleId}/analyticsReportRequests`))
    .data;
  if (!istekler.length) return { durum: "talep-yok" };
  const sonuc = { durum: "hazir", kurulum: [], oturum: [], kesif: [] };
  for (const talep of istekler) {
    const raporlar = (
      await api(`/v1/analyticsReportRequests/${talep.id}/reports?limit=200`)
    ).data;
    for (const rapor of raporlar) {
      const anahtar = RAPORLAR[rapor.attributes.name];
      if (!anahtar) continue;
      const ornekler = (
        await api(
          `/v1/analyticsReports/${rapor.id}/instances?filter[granularity]=DAILY&limit=200`,
        )
      ).data;
      for (const o of ornekler) {
        const yol = join(HAM, "analitik", anahtar, `${o.id}.tsv`);
        let metin = existsSync(yol) ? readFileSync(yol, "utf8") : null;
        if (metin === null) {
          const parcalar = (
            await api(`/v1/analyticsReportInstances/${o.id}/segments`)
          ).data;
          metin = "";
          for (const p of parcalar) {
            const r = await istek(p.attributes.url);
            const tampon = Buffer.from(await r.arrayBuffer());
            const acik =
              tampon[0] === 0x1f
                ? gunzipSync(tampon).toString("utf8")
                : tampon.toString("utf8");
            // keep the header only once
            metin += metin ? acik.split("\n").slice(1).join("\n") : acik;
          }
          yaz(yol, metin);
        }
        for (const s of tsv(metin)) {
          const tarih = s.Date;
          const ulke = s.Territory ?? "";
          if (anahtar === "kurulum") {
            const olay = (s.Event ?? "").toLowerCase();
            sonuc.kurulum.push([
              tarih,
              ulke,
              olay.startsWith("delet") ? "silme" : "kurulum",
              sayi(s, "Counts"),
            ]);
          } else if (anahtar === "oturum") {
            sonuc.oturum.push([
              tarih,
              ulke,
              sayi(s, "Sessions"),
              sayi(s, "Total Session Duration"),
            ]);
          } else {
            const olay = (s.Event ?? "").toLowerCase();
            const k = olay.includes("impression")
              ? "gosterim"
              : olay.includes("page")
                ? "sayfa"
                : "diger";
            sonuc.kesif.push([tarih, ulke, k, sayi(s, "Counts")]);
          }
        }
      }
    }
  }
  return sonuc;
}

// Public lookup: rating, current version and when it went live. Release times feed the PostHog
// filter that drops App Review traffic (events from a version before it was live).
export async function magazaBilgisi(appleId) {
  const bilgi = {};
  for (const ulke of ["tr", "us"]) {
    try {
      const r = (
        await jsonIstek(
          `https://itunes.apple.com/lookup?id=${appleId}&country=${ulke}`,
        )
      ).results?.[0];
      if (!r) continue;
      bilgi[ulke] = {
        puan: r.averageUserRating ?? null,
        puanSayisi: r.userRatingCount ?? 0,
      };
      bilgi.surum = r.version;
      bilgi.surumTarihi = r.currentVersionReleaseDate;
    } catch {
      // lookup is best effort
    }
  }
  return bilgi;
}

// version -> first time it was seen live; seeded with the versions that predate the dashboard
export function surumKaydi(appleId, bilgi) {
  const yol = join(VERI, "surumler.json");
  // optional seed in pano.config.json: oyun.ilkCanliSurum = { "1.2.1": "2026-12-08T07:50:00Z" }
  const tohum = Object.fromEntries(
    OYUNLAR.filter((o) => o.ilkCanliSurum).map((o) => [
      o.appleId,
      o.ilkCanliSurum,
    ]),
  );
  const kayit = jsonOku(yol, tohum);
  kayit[appleId] ??= {};
  if (bilgi.surum && !kayit[appleId][bilgi.surum]) {
    kayit[appleId][bilgi.surum] = bilgi.surumTarihi ?? new Date().toISOString();
  }
  yaz(yol, JSON.stringify(kayit, null, 1));
  return kayit[appleId];
}
