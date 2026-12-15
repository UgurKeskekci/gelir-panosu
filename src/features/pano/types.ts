// Shape of veri/ozet.json, written by scripts/topla/index.mjs.

export type OyunMeta = {
  id: string;
  ad: string;
  appleId: string;
  admobApp: string;
  posthog: boolean;
};

export type KaynakAdi =
  "magaza" | "asc" | "admob" | "revenuecat" | "analitik" | "posthog";

export type KaynakDurumu =
  | { tamam: true; zaman: string; sn: number }
  | { tamam: false; hata: string; sonBasari: string | null };

export type MagazaBilgisi = {
  tr?: { puan: number | null; puanSayisi: number };
  us?: { puan: number | null; puanSayisi: number };
  surum?: string;
  surumTarihi?: string;
};

// [tarih, appleId, ulke, tur, adet]
export type SatisSatiri = [
  string,
  string,
  string,
  "indirme" | "yenidenIndirme" | "guncelleme" | "iap",
  number,
];
// [tarih, admobApp, ulke, format, kazancUSD, gosterim, istek, tiklama]
export type ReklamSatiri = [
  string,
  string,
  string,
  string,
  number,
  number,
  number,
  number,
];

export type RcGun = {
  gelir?: number;
  islem?: number;
  yeni?: number;
  aktif?: number;
};

export type Sayim = { ad: string; adet: number };

export type PostHogPencere = {
  oyuncu: number;
  yeniOyuncu: number;
  oturum: number;
  ortOturumSn: number | null;
  toplamSaat: number;
  huni: {
    bolum: number;
    basladi: number;
    bitti: number;
    birakti: number;
    ortDk: number | null;
  }[];
  asamalar: {
    bolum: number;
    asama: string;
    ulasan: number;
    gecen: number;
    birakan: number;
    ortSn: number | null;
    ortHata: number | null;
    takilan: number;
    ipucu: number;
    hata: number;
  }[];
  oturumDagilim: Sayim[];
  ulkeler: Sayim[];
  cihazlar: Sayim[];
  diller: Sayim[];
  hatalar: Sayim[];
  gelir: {
    gecisReklami: number;
    odulluIstek: number;
    odulluIzlendi: number;
    dukkanAcilis: number;
    reklamsizOneri: number;
    satinBasla: number;
    satinSonuc: Sayim[];
  };
};

export type PostHogVeri = {
  gunluk: Record<
    string,
    { aktif: number; yeni: number; oturum: number; sureSn: number }
  >;
  pencereler: Record<string, PostHogPencere>;
  tutunma: {
    kohort: string;
    kisi: number;
    g1: number;
    g7: number;
    g1Olcu: boolean;
    g7Olcu: boolean;
  }[];
  toplamOyuncu: number;
  ilkGun: string;
};

export type AnalitikVeri =
  | { durum: "talep-yok" }
  | {
      durum: "hazir";
      // [tarih, ulke, olay, adet]
      kurulum: [string, string, "kurulum" | "silme", number][];
      // [tarih, ulke, oturum, toplamSureSn]
      oturum: [string, string, number, number][];
      // [tarih, ulke, olay, adet]
      kesif: [string, string, "gosterim" | "sayfa" | "diger", number][];
    };

export type Ozet = {
  olusturma: string;
  // bundled sample data (ornek/ozet.json), shown with a banner
  ornek?: boolean;
  // frozen snapshot for a fixed-date preview: no refresh, dates stay put
  sabit?: { not: string };
  gunSayisi: number;
  oyunlar: OyunMeta[];
  durum: Partial<Record<KaynakAdi, KaynakDurumu>>;
  kaynaklar: {
    magaza: Record<string, MagazaBilgisi> | null;
    asc: { satirlar: SatisSatiri[]; sonGun: string } | null;
    admob: { satirlar: ReklamSatiri[]; kur: number | null } | null;
    revenuecat: Record<
      string,
      { gunluk: Record<string, RcGun>; ozet: Record<string, number> }
    > | null;
    analitik: Record<string, AnalitikVeri> | null;
    posthog: Record<string, PostHogVeri> | null;
  };
};

export type Donem = 7 | 30 | 90;
export type ParaBirimi = "TRY" | "USD";
