// Collector: pulls every source and writes veri/ozet.json, the only file the dashboard reads.
// Each source is isolated: if one fails, its previous data is kept and the error is shown on the dashboard.
//   npm run topla
import { join } from "node:path";

import { admob, admobAyarli } from "./admob.mjs";
import {
  analitik,
  ascAyarli,
  magazaBilgisi,
  satislar,
  surumKaydi,
} from "./asc.mjs";
import { GUN_SAYISI, VERI, jsonOku, simdi, yaz } from "./ortak.mjs";
import { OYUNLAR } from "./oyunlar.mjs";
import { posthog } from "./posthog.mjs";
import { revenuecat } from "./revenuecat.mjs";

const OZET = join(VERI, "ozet.json");
const onceki = jsonOku(OZET, { kaynaklar: {} });
const kaynaklar = {};
const durum = {};

// sources without settings in pano.config.json are skipped and marked, not reported as errors
const AYARLI = {
  magaza: () => OYUNLAR.some((o) => o.appleId),
  asc: ascAyarli,
  analitik: ascAyarli,
  admob: admobAyarli,
  revenuecat: () => OYUNLAR.some((o) => o.revenuecat?.proje),
  posthog: () => OYUNLAR.some((o) => o.posthogProje),
};

async function kaynak(ad, is) {
  if (!AYARLI[ad]()) {
    kaynaklar[ad] = null;
    durum[ad] = { tamam: false, hata: "ayarlanmadı", sonBasari: null };
    console.log(`atla  ${ad}: ayarlanmadı`);
    return;
  }
  const t0 = Date.now();
  try {
    kaynaklar[ad] = await is();
    durum[ad] = {
      tamam: true,
      zaman: new Date().toISOString(),
      sn: (Date.now() - t0) / 1000,
    };
  } catch (e) {
    kaynaklar[ad] = onceki.kaynaklar?.[ad] ?? null;
    durum[ad] = {
      tamam: false,
      hata: String(e.message ?? e).slice(0, 400),
      sonBasari: onceki.durum?.[ad]?.zaman ?? null,
    };
  }
  console.log(
    `${durum[ad].tamam ? "tamam" : "HATA "} ${ad}${durum[ad].tamam ? ` (${durum[ad].sn.toFixed(1)} sn)` : `: ${durum[ad].hata}`}`,
  );
}

await kaynak("magaza", async () => {
  const sonuc = {};
  for (const o of OYUNLAR.filter((x) => x.appleId))
    sonuc[o.id] = await magazaBilgisi(o.appleId);
  return sonuc;
});

await Promise.all([
  kaynak("asc", () => satislar(GUN_SAYISI)),
  kaynak("admob", () => admob(GUN_SAYISI)),
  kaynak("revenuecat", async () => {
    const sonuc = {};
    for (const o of OYUNLAR.filter((x) => x.revenuecat?.proje))
      sonuc[o.id] = await revenuecat(o, GUN_SAYISI);
    return sonuc;
  }),
  kaynak("analitik", async () => {
    const sonuc = {};
    for (const o of OYUNLAR.filter((x) => x.appleId))
      sonuc[o.id] = await analitik(o.appleId);
    return sonuc;
  }),
  kaynak("posthog", async () => {
    const sonuc = {};
    for (const o of OYUNLAR.filter((x) => x.posthogProje)) {
      const surumler = surumKaydi(o.appleId, kaynaklar.magaza?.[o.id] ?? {});
      sonuc[o.id] = await posthog(o.posthogProje, surumler);
    }
    return sonuc;
  }),
]);

yaz(
  OZET,
  JSON.stringify({
    olusturma: simdi().toISOString(),
    gunSayisi: GUN_SAYISI,
    oyunlar: OYUNLAR.map(({ id, ad, appleId, admobApp, posthogProje }) => ({
      id,
      ad,
      appleId: appleId ?? "",
      admobApp: admobApp ?? "",
      posthog: Boolean(posthogProje),
    })),
    durum,
    kaynaklar,
  }),
);
console.log(`yazıldı ${OZET}`);
