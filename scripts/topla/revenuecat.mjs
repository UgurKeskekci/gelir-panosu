// RevenueCat API v2 (read-only keys per project): daily revenue, transactions, new and active customers.
import { gizliOku, gunAdi, jsonIstek, simdi } from "./ortak.mjs";

const GRAFIKLER = {
  revenue: { 0: "gelir", 1: "islem" },
  customers_new: { 0: "yeni" },
  customers_active: { 0: "aktif" },
};

// returns { gunluk: { [tarih]: { gelir, islem, yeni, aktif } }, ozet: { [metricId]: value } }
export async function revenuecat(oyun, gunSayisi) {
  const anahtar = gizliOku(oyun.revenuecat.anahtarDosyasi);
  const H = { headers: { Authorization: `Bearer ${anahtar}` } };
  const taban = `https://api.revenuecat.com/v2/projects/${oyun.revenuecat.proje}`;
  const son = simdi();
  const bitis = gunAdi(son, "UTC");
  const baslangic = gunAdi(
    new Date(son.getTime() - (gunSayisi - 1) * 86400000),
    "UTC",
  );
  const gunluk = {};
  for (const [grafik, olcu] of Object.entries(GRAFIKLER)) {
    const d = await jsonIstek(
      `${taban}/charts/${grafik}?resolution=day&start_date=${baslangic}&end_date=${bitis}`,
      H,
    );
    for (const v of d.values ?? []) {
      const ad = olcu[v.measure];
      if (!ad) continue;
      const t = gunAdi(new Date(v.cohort * 1000), "UTC");
      gunluk[t] ??= {};
      gunluk[t][ad] = v.value;
    }
  }
  const ozet = {};
  for (const m of (await jsonIstek(`${taban}/metrics/overview`, H)).metrics ??
    [])
    ozet[m.id] = m.value;
  return { gunluk, ozet };
}
