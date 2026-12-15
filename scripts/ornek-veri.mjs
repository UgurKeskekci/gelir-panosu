// Writes ornek/ozet.json: made-up games and numbers in the exact shape the collector produces, so the
// dashboard opens without any account. Deterministic (fixed seed and end date), so the file only
// changes when this script changes.
//   npm run ornek
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const KOK = join(dirname(fileURLToPath(import.meta.url)), "..");
const HEDEF = join(KOK, "ornek", "ozet.json");
const GUN_SAYISI = 120;
const OLUSTURMA = "2026-12-12T06:00:00.000Z";
const SON_GUN = "2026-12-12";

// small seeded PRNG (mulberry32)
let tohum = 20261212;
function rastgele() {
  tohum |= 0;
  tohum = (tohum + 0x6d2b79f5) | 0;
  let t = Math.imul(tohum ^ (tohum >>> 15), 1 | tohum);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const arasi = (a, b) => a + rastgele() * (b - a);
const tam = (a, b) => Math.floor(arasi(a, b + 1));
const yuvarla = (n, b = 6) => Number(n.toFixed(b));

function gunEkle(tarih, n) {
  const d = new Date(`${tarih}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
const GUNLER = Array.from({ length: GUN_SAYISI }, (_, i) =>
  gunEkle(SON_GUN, i - GUN_SAYISI + 1),
);

const OYUNLAR = [
  {
    id: "ornek-kule",
    ad: "Örnek Oyun: Kule",
    appleId: "1000000001",
    admobApp: "ca-app-pub-0000000000000000~0000000001",
    posthog: true,
    // daily ad revenue in USD, downloads
    reklam: [0.6, 3.2],
    indirme: [8, 40],
    satisOlasiligi: 0.25,
  },
  {
    id: "ornek-bulmaca",
    ad: "Örnek Oyun: Bulmaca",
    appleId: "1000000002",
    admobApp: "ca-app-pub-0000000000000000~0000000002",
    posthog: false,
    reklam: [0.05, 0.9],
    indirme: [2, 15],
    satisOlasiligi: 0.08,
  },
  {
    id: "ornek-kosu",
    ad: "Örnek Oyun: Koşu",
    appleId: "1000000003",
    admobApp: "ca-app-pub-0000000000000000~0000000003",
    posthog: false,
    reklam: [0, 0.3],
    indirme: [0, 6],
    satisOlasiligi: 0.02,
  },
];

const ULKELER = ["TR", "US", "DE", "AZ", "GB", "NL", "FR", "BR"];
const ULKE_PAYI = [0.42, 0.18, 0.1, 0.08, 0.07, 0.06, 0.05, 0.04];
const FORMATLAR = [
  ["REWARDED", 0.55],
  ["INTERSTITIAL", 0.35],
  ["BANNER", 0.1],
];

const asc = [];
const admob = [];
const revenuecat = {};
const analitik = {};
const magaza = {};

for (const o of OYUNLAR) {
  const rcGunluk = {};
  const kurulum = [];
  const oturum = [];
  const kesif = [];
  GUNLER.forEach((t, i) => {
    // slow growth over the period plus weekend bumps
    const egilim = 0.6 + (i / GUN_SAYISI) * 0.8;
    const haftaSonu = [0, 6].includes(new Date(`${t}T12:00:00Z`).getUTCDay())
      ? 1.25
      : 1;
    const indirme = Math.round(arasi(...o.indirme) * egilim * haftaSonu);
    const gelir = arasi(...o.reklam) * egilim * haftaSonu;
    ULKELER.forEach((u, k) => {
      const pay = ULKE_PAYI[k] * arasi(0.7, 1.3);
      const adet = Math.round(indirme * pay);
      if (adet) asc.push([t, o.appleId, u, "indirme", adet]);
      if (rastgele() < 0.15) asc.push([t, o.appleId, u, "yenidenIndirme", 1]);
      if (rastgele() < o.satisOlasiligi * ULKE_PAYI[k])
        asc.push([t, o.appleId, u, "iap", 1]);
      for (const [f, fp] of FORMATLAR) {
        const usd = yuvarla(gelir * pay * fp);
        const gosterim = Math.round((usd / arasi(1.5, 6)) * 1000);
        if (!gosterim) continue;
        const istek = Math.round(gosterim * arasi(1.05, 1.6));
        admob.push([
          t,
          o.admobApp,
          u,
          f,
          usd,
          gosterim,
          istek,
          tam(0, Math.ceil(gosterim / 60)),
        ]);
      }
    });
    const satis = rastgele() < o.satisOlasiligi;
    rcGunluk[t] = {
      gelir: satis ? yuvarla(arasi(0.99, 4.99), 2) : 0,
      islem: satis ? 1 : 0,
      yeni: Math.round(indirme * arasi(0.8, 1.1)),
      aktif: Math.round(indirme * arasi(2.5, 4)),
    };
    kurulum.push([t, "TR", "kurulum", indirme]);
    kurulum.push([t, "TR", "silme", Math.round(indirme * arasi(0.1, 0.35))]);
    const ot = Math.round(indirme * arasi(3, 6));
    oturum.push([t, "TR", ot, Math.round(ot * arasi(180, 420))]);
    kesif.push([t, "TR", "gosterim", Math.round(indirme * arasi(18, 30))]);
    kesif.push([t, "TR", "sayfa", Math.round(indirme * arasi(2, 4))]);
  });
  revenuecat[o.id] = {
    gunluk: rcGunluk,
    ozet: { active_users: tam(40, 300), revenue: yuvarla(arasi(5, 40), 2) },
  };
  analitik[o.id] = { durum: "hazir", kurulum, oturum, kesif };
  magaza[o.id] = {
    tr: { puan: yuvarla(arasi(3.9, 4.8), 1), puanSayisi: tam(3, 60) },
    surum: `1.${tam(0, 4)}.${tam(0, 9)}`,
    surumTarihi: `${gunEkle(SON_GUN, -tam(3, 30))}T08:00:00Z`,
  };
}

// in-game behaviour for the first sample game
const ASAMALAR = ["Giriş", "İlk kat", "Kilitli kapı", "Hazine odası"];
function pencere(gun) {
  const oyuncu = Math.round(gun * arasi(18, 26));
  let kalan = oyuncu;
  const huni = [1, 2, 3, 4, 5].map((bolum) => {
    const basladi = kalan;
    const bitti = Math.round(basladi * arasi(0.55, 0.85));
    kalan = bitti;
    return {
      bolum,
      basladi,
      bitti,
      birakti: basladi - bitti,
      ortDk: yuvarla(arasi(3, 11), 1),
    };
  });
  const asamalar = huni.flatMap((b) =>
    ASAMALAR.map((asama, i) => {
      const ulasan = Math.round(b.basladi * (1 - i * 0.08));
      const gecen = Math.round(ulasan * arasi(0.8, 0.98));
      return {
        bolum: b.bolum,
        asama,
        ulasan,
        gecen,
        birakan: ulasan - gecen,
        ortSn: yuvarla(arasi(20, 140), 0),
        ortHata: yuvarla(arasi(0, 3), 1),
        takilan: Math.round((ulasan - gecen) * arasi(0.3, 0.9)),
        ipucu: Math.round(ulasan * arasi(0.05, 0.3)),
        hata: tam(0, 3),
      };
    }),
  );
  const sayim = (adlar) =>
    adlar
      .map((ad) => ({ ad, adet: tam(1, Math.max(2, oyuncu / 3)) }))
      .sort((a, b) => b.adet - a.adet);
  return {
    oyuncu,
    yeniOyuncu: Math.round(oyuncu * arasi(0.5, 0.8)),
    oturum: Math.round(oyuncu * arasi(2, 4)),
    ortOturumSn: yuvarla(arasi(240, 520), 0),
    toplamSaat: yuvarla(oyuncu * arasi(0.4, 1.2), 1),
    huni,
    asamalar,
    oturumDagilim: sayim(["1", "2-3", "4-7", "8+"]),
    ulkeler: sayim(ULKELER.slice(0, 5)),
    cihazlar: sayim(["iPhone 15", "iPhone 13", "iPhone 16 Pro", "iPad"]),
    diller: sayim(["tr", "en", "de"]),
    hatalar: sayim(["ag_zaman_asimi", "reklam_yuklenmedi"]),
    gelir: {
      gecisReklami: Math.round(oyuncu * arasi(2, 5)),
      odulluIstek: Math.round(oyuncu * arasi(1, 2)),
      odulluIzlendi: Math.round(oyuncu * arasi(0.6, 1)),
      dukkanAcilis: Math.round(oyuncu * arasi(0.2, 0.5)),
      reklamsizOneri: Math.round(oyuncu * arasi(0.3, 0.6)),
      satinBasla: tam(1, 8),
      satinSonuc: [
        { ad: "tamam", adet: tam(1, 4) },
        { ad: "iptal", adet: tam(0, 3) },
      ],
    },
  };
}
const ilkGun = gunEkle(SON_GUN, -89);
const gunluk = {};
for (const t of GUNLER.slice(-90)) {
  const aktif = tam(8, 40);
  gunluk[t] = {
    aktif,
    yeni: Math.round(aktif * arasi(0.3, 0.6)),
    oturum: Math.round(aktif * arasi(1.5, 3)),
    sureSn: Math.round(aktif * arasi(600, 1500)),
  };
}
const posthog = {
  "ornek-kule": {
    gunluk,
    pencereler: { 7: pencere(7), 30: pencere(30), 90: pencere(90) },
    tutunma: Array.from({ length: 8 }, (_, i) => {
      const kisi = tam(20, 80);
      return {
        kohort: gunEkle(SON_GUN, -7 * (8 - i)),
        kisi,
        g1: Math.round(kisi * arasi(0.2, 0.4)),
        g7: Math.round(kisi * arasi(0.05, 0.15)),
        g1Olcu: true,
        g7Olcu: i < 7,
      };
    }),
    toplamOyuncu: tam(900, 1500),
    ilkGun,
  },
};

const tamam = { tamam: true, zaman: OLUSTURMA, sn: 1.2 };
mkdirSync(dirname(HEDEF), { recursive: true });
writeFileSync(
  HEDEF,
  JSON.stringify({
    olusturma: OLUSTURMA,
    gunSayisi: GUN_SAYISI,
    oyunlar: OYUNLAR.map(({ id, ad, appleId, admobApp, posthog: ph }) => ({
      id,
      ad,
      appleId,
      admobApp,
      posthog: ph,
    })),
    durum: {
      magaza: tamam,
      asc: tamam,
      admob: tamam,
      revenuecat: tamam,
      analitik: tamam,
      posthog: tamam,
    },
    kaynaklar: {
      magaza,
      asc: { satirlar: asc, sonGun: gunEkle(SON_GUN, -1) },
      admob: { satirlar: admob, kur: 42.5 },
      revenuecat,
      analitik,
      posthog,
    },
  }),
);
console.log(`yazıldı ${HEDEF}`);
