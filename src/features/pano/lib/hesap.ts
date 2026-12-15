// Pure aggregation over the summary. Periods end yesterday (complete days) so every source covers the same days;
// today's partial numbers are reported separately.
import type { OyunMeta, Ozet, ParaBirimi } from "../types";

// color follows the game's place in pano.config.json (three validated slots, then they repeat)
export function oyunRenkleri(
  oyunlar: { id: string }[],
): Record<string, string> {
  return Object.fromEntries(
    oyunlar.map((o, i) => [o.id, `var(--seri-${(i % 3) + 1})`]),
  );
}

export function gunEkle(tarih: string, n: number) {
  const d = new Date(`${tarih}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function bugunIst(simdi = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Istanbul",
  }).format(simdi);
}

export function donemGunleri(bitis: string, donem: number) {
  return Array.from({ length: donem }, (_, i) => gunEkle(bitis, i - donem + 1));
}

export type GunDegeri = {
  reklam: number; // USD
  iap: number; // USD
  indirme: number;
  yenidenIndirme: number;
  guncelleme: number;
  iapAdet: number;
  gosterim: number;
  istek: number;
  tiklama: number;
  rcYeni: number;
  rcAktif: number;
};

const bos = (): GunDegeri => ({
  reklam: 0,
  iap: 0,
  indirme: 0,
  yenidenIndirme: 0,
  guncelleme: 0,
  iapAdet: 0,
  gosterim: 0,
  istek: 0,
  tiklama: 0,
  rcYeni: 0,
  rcAktif: 0,
});

// tarih -> oyunId -> values
export type Gunluk = Record<string, Record<string, GunDegeri>>;

export function gunlukTablo(ozet: Ozet): Gunluk {
  const t: Gunluk = {};
  const al = (tarih: string, oyun: string) =>
    ((t[tarih] ??= {})[oyun] ??= bos());
  const apple = Object.fromEntries(ozet.oyunlar.map((o) => [o.appleId, o.id]));
  const admob = Object.fromEntries(ozet.oyunlar.map((o) => [o.admobApp, o.id]));
  for (const [tarih, app, , tur, adet] of ozet.kaynaklar.asc?.satirlar ?? []) {
    const o = apple[app];
    if (!o) continue;
    const g = al(tarih, o);
    if (tur === "iap") g.iapAdet += adet;
    else g[tur] += adet;
  }
  for (const [tarih, app, , , usd, gos, ist, tik] of ozet.kaynaklar.admob
    ?.satirlar ?? []) {
    const o = admob[app];
    if (!o) continue;
    const g = al(tarih, o);
    g.reklam += usd;
    g.gosterim += gos;
    g.istek += ist;
    g.tiklama += tik;
  }
  for (const [o, veri] of Object.entries(ozet.kaynaklar.revenuecat ?? {})) {
    for (const [tarih, v] of Object.entries(veri.gunluk)) {
      const g = al(tarih, o);
      g.iap += v.gelir ?? 0;
      g.rcYeni += v.yeni ?? 0;
      g.rcAktif += v.aktif ?? 0;
    }
  }
  return t;
}

export function topla(
  gunluk: Gunluk,
  gunler: string[],
  oyunlar: string[],
): GunDegeri {
  const s = bos();
  for (const t of gunler)
    for (const o of oyunlar) {
      const g = gunluk[t]?.[o];
      if (!g) continue;
      for (const k of Object.keys(s) as (keyof GunDegeri)[]) s[k] += g[k];
    }
  return s;
}

export function paraCevir(usd: number, para: ParaBirimi, kur: number | null) {
  return para === "TRY" && kur ? usd * kur : usd;
}

export function para(deger: number, birim: ParaBirimi, kisa = false) {
  const kucuk = Math.abs(deger) < 10;
  return new Intl.NumberFormat("tr-TR", {
    style: "currency",
    currency: birim,
    maximumFractionDigits: kisa ? (kucuk ? 2 : 0) : 2,
    minimumFractionDigits: kisa ? 0 : 2,
  }).format(deger);
}

export function sayi(deger: number, ondalik = 0) {
  return new Intl.NumberFormat("tr-TR", {
    maximumFractionDigits: ondalik,
  }).format(deger);
}

export function yuzde(deger: number | null, ondalik = 0) {
  return deger == null || !Number.isFinite(deger)
    ? "–"
    : `%${sayi(deger * 100, ondalik)}`;
}

export function sure(sn: number | null) {
  if (sn == null) return "–";
  if (sn < 60) return `${Math.round(sn)} sn`;
  const dk = Math.floor(sn / 60);
  const kalan = Math.round(sn % 60);
  return dk < 60
    ? `${dk} dk${kalan ? ` ${kalan} sn` : ""}`
    : `${sayi(dk / 60, 1)} sa`;
}

const ulkeAdi = new Intl.DisplayNames(["tr"], { type: "region" });
// regional-indicator flag emoji from an ISO 3166 alpha-2 code
export function bayrak(kod: string) {
  if (!/^[A-Z]{2}$/.test(kod)) return "";
  return String.fromCodePoint(
    ...[...kod].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65),
  );
}

export function ulke(kod: string) {
  if (!kod || kod === "?") return "Bilinmiyor";
  try {
    return ulkeAdi.of(kod) ?? kod;
  } catch {
    return kod;
  }
}

export function kisaTarih(tarih: string) {
  return new Intl.DateTimeFormat("tr-TR", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(new Date(`${tarih}T12:00:00Z`));
}

// change vs the previous period of the same length (null when the previous period is not fully covered)
export function degisim(
  simdi: number,
  onceki: number | null,
): number | "yeni" | null {
  if (onceki == null) return null;
  if (onceki === 0) return simdi === 0 ? 0 : "yeni";
  return (simdi - onceki) / onceki;
}

export type UlkeSatiri = {
  kod: string;
  indirme: number;
  reklam: number;
  gosterim: number;
  iapAdet: number;
};

export function ulkeTablosu(
  ozet: Ozet,
  gunler: Set<string>,
  oyunlar: OyunMeta[],
): UlkeSatiri[] {
  const s: Record<string, UlkeSatiri> = {};
  const al = (k: string) =>
    (s[k || "?"] ??= {
      kod: k || "?",
      indirme: 0,
      reklam: 0,
      gosterim: 0,
      iapAdet: 0,
    });
  const apple = new Set(oyunlar.map((o) => o.appleId));
  const admob = new Set(oyunlar.map((o) => o.admobApp));
  for (const [t, app, u, tur, adet] of ozet.kaynaklar.asc?.satirlar ?? []) {
    if (!gunler.has(t) || !apple.has(app)) continue;
    if (tur === "indirme") al(u).indirme += adet;
    if (tur === "iap") al(u).iapAdet += adet;
  }
  for (const [t, app, u, , usd, gos] of ozet.kaynaklar.admob?.satirlar ?? []) {
    if (!gunler.has(t) || !admob.has(app)) continue;
    al(u).reklam += usd;
    al(u).gosterim += gos;
  }
  return Object.values(s)
    .filter((u) => u.indirme || u.reklam || u.gosterim || u.iapAdet)
    .sort((a, b) => b.indirme - a.indirme || b.reklam - a.reklam);
}

const FORMAT_ADI: Record<string, string> = {
  rewarded: "Ödüllü",
  interstitial: "Geçiş",
  banner: "Banner",
  rewarded_interstitial: "Ödüllü geçiş",
  app_open: "Açılış",
  native: "Yerel",
};

export function formatTablosu(
  ozet: Ozet,
  gunler: Set<string>,
  oyunlar: OyunMeta[],
) {
  const s: Record<
    string,
    {
      ad: string;
      reklam: number;
      gosterim: number;
      istek: number;
      tiklama: number;
    }
  > = {};
  const admob = new Set(oyunlar.map((o) => o.admobApp));
  for (const [t, app, , f, usd, gos, ist, tik] of ozet.kaynaklar.admob
    ?.satirlar ?? []) {
    if (!gunler.has(t) || !admob.has(app)) continue;
    const k = (s[f] ??= {
      ad: FORMAT_ADI[f.toLowerCase()] ?? f,
      reklam: 0,
      gosterim: 0,
      istek: 0,
      tiklama: 0,
    });
    k.reklam += usd;
    k.gosterim += gos;
    k.istek += ist;
    k.tiklama += tik;
  }
  return Object.values(s).sort((a, b) => b.reklam - a.reklam);
}
