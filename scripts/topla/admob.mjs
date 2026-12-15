// AdMob Reporting API (OAuth, admob.readonly). Earnings in USD by day, app, country and ad format,
// plus a TRY total to derive the USD->TRY rate the dashboard uses for its currency switch.
import { gizliOku, gunAdi, jsonIstek, simdi } from "./ortak.mjs";
import { AYAR } from "./oyunlar.mjs";

const HESAP = `accounts/${AYAR.admob?.yayinciKimligi}`;

export const admobAyarli = () => Boolean(AYAR.admob?.yayinciKimligi);

async function erisim() {
  const { installed: c } = JSON.parse(gizliOku("admob-istemci.json"));
  const { refresh_token } = JSON.parse(gizliOku("admob-token.json"));
  const t = await jsonIstek("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: c.client_id,
      client_secret: c.client_secret,
      refresh_token,
      grant_type: "refresh_token",
    }),
  });
  return t.access_token;
}

const tarih = (d) => {
  const [y, m, g] = gunAdi(d).split("-").map(Number);
  return { year: y, month: m, day: g };
};

async function rapor(jeton, gunSayisi, boyutlar, metrikler, paraBirimi) {
  const bitis = simdi();
  const baslangic = new Date(bitis.getTime() - (gunSayisi - 1) * 86400000);
  const satirlar = await jsonIstek(
    `https://admob.googleapis.com/v1/${HESAP}/networkReport:generate`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${jeton}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        reportSpec: {
          dateRange: { startDate: tarih(baslangic), endDate: tarih(bitis) },
          dimensions: boyutlar,
          metrics: metrikler,
          localizationSettings: { currencyCode: paraBirimi },
        },
      }),
    },
  );
  return satirlar.filter((s) => s.row).map((s) => s.row);
}

const g = (d) => `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`;

// rows: [tarih, admobApp, ulke, format, kazancUSD, gosterim, istek, tiklama]
export async function admob(gunSayisi) {
  const jeton = await erisim();
  const ham = await rapor(
    jeton,
    gunSayisi,
    ["DATE", "APP", "COUNTRY", "FORMAT"],
    ["ESTIMATED_EARNINGS", "IMPRESSIONS", "AD_REQUESTS", "CLICKS"],
    "USD",
  );
  const satirlar = ham.map((r) => [
    g(r.dimensionValues.DATE.value),
    r.dimensionValues.APP.value,
    r.dimensionValues.COUNTRY?.value ?? "",
    r.dimensionValues.FORMAT?.value ?? "",
    Number(r.metricValues.ESTIMATED_EARNINGS?.microsValue ?? 0) / 1e6,
    Number(r.metricValues.IMPRESSIONS?.integerValue ?? 0),
    Number(r.metricValues.AD_REQUESTS?.integerValue ?? 0),
    Number(r.metricValues.CLICKS?.integerValue ?? 0),
  ]);
  // same 30 days in both currencies -> implied rate
  const usd = await rapor(jeton, 30, ["DATE"], ["ESTIMATED_EARNINGS"], "USD");
  const tl = await rapor(jeton, 30, ["DATE"], ["ESTIMATED_EARNINGS"], "TRY");
  const topla = (l) =>
    l.reduce(
      (a, r) => a + Number(r.metricValues.ESTIMATED_EARNINGS?.microsValue ?? 0),
      0,
    );
  const kur = topla(usd) > 0 ? topla(tl) / topla(usd) : null;
  return { satirlar, kur };
}
