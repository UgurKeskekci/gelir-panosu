// PostHog (HogQL over the query API), for games that send the chapter events below (oyun.posthogProje).
// Development builds, simulators, App Review devices and any version before it went live are dropped.
import {
  BITIS,
  SAAT_DILIMI,
  gizliOku,
  gunAdi,
  gunler,
  jsonIstek,
  simdi,
} from "./ortak.mjs";
import { AYAR } from "./oyunlar.mjs";

const SUNUCU = AYAR.posthog?.sunucu ?? "https://eu.posthog.com";

const PENCERELER = [7, 30, 90];
const OYUN_OLAYLARI = [
  "bolum_basladi",
  "bolum_bitti",
  "bolum_birakildi",
  "asama_basladi",
  "asama_bitti",
  "asama_birakildi",
  "takildi",
  "hata",
  "ipucu",
  "arka_plana",
  "oturum_basladi",
  "ilk_acilis",
  "reklam_gecis",
  "reklam_odullu_istek",
  "reklam_odullu_sonuc",
  "reklamsiz_oneri",
  "dukkan",
  "satin_basla",
  "satin_sonuc",
  "jeton_teklifi",
  "att",
];

async function sorgu(proje, hogql) {
  const d = await jsonIstek(`${SUNUCU}/api/projects/${proje}/query/`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${gizliOku("posthog.key")}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      query: { kind: "HogQLQuery", query: hogql },
      refresh: "force_blocking",
    }),
  });
  return d.results ?? [];
}

function filtre(surumler) {
  const canli = Object.entries(surumler)
    .filter(([v, t]) => /^[\d.]+$/.test(v) && /^[\dTZ:.-]+$/.test(t))
    .map(
      ([v, t]) =>
        `(properties.$app_version = '${v}' and timestamp >= parseDateTimeBestEffort('${t}'))`,
    );
  return [
    "coalesce(toString(properties.gelistirme), '') != 'true'",
    "coalesce(properties.$device_name, '') not like 'Simulator%'",
    "coalesce(properties.$device_name, '') not like 'iPhone99%'",
    `(${canli.length ? canli.join(" or ") : "false"})`,
    ...(BITIS
      ? [`timestamp < parseDateTimeBestEffort('${BITIS.toISOString()}')`]
      : []),
  ].join(" and ");
}

const ort = (l) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : null);
const sirala = (n) =>
  Object.entries(n)
    .map(([k, v]) => ({ ad: k, adet: v }))
    .sort((a, b) => b.adet - a.adet);

export async function posthog(proje, surumler) {
  const F = filtre(surumler);
  const bugun = gunAdi(simdi());
  const takvim = gunler(90);

  // one row per player: active days, first seen, country, device, language
  const kisiler = await sorgu(
    proje,
    `select distinct_id, groupUniqArray(toString(toDate(toTimeZone(timestamp, '${SAAT_DILIMI}')))),
            toString(toDate(toTimeZone(min(timestamp), '${SAAT_DILIMI}'))),
            any(properties.$geoip_country_code), any(properties.$device_name), any(properties.$os_version),
            argMax(properties.dil, timestamp), argMax(properties.biten_bolum, timestamp)
       from events where ${F} group by distinct_id limit 100000`,
  );

  // raw game events (small volume): computed per window in JS so every window is exact
  const olaylar = await sorgu(
    proje,
    `select toString(toDate(toTimeZone(timestamp, '${SAAT_DILIMI}'))), distinct_id, event,
            properties.bolum, properties.asama, properties.aktif_sn, properties.hata, properties.ipucu,
            properties.sure_dk, properties.tur, properties.oturum_no, properties.on_planda_sn,
            properties.sonuc, properties.urun, properties.yer
       from events where ${F} and event in (${OYUN_OLAYLARI.map((e) => `'${e}'`).join(",")})
       order by timestamp limit 300000`,
  );
  const O = olaylar.map((r) => ({
    gun: r[0],
    kisi: r[1],
    olay: r[2],
    bolum: r[3],
    asama: r[4],
    aktifSn: Number(r[5]) || 0,
    hata: Number(r[6]) || 0,
    ipucu: Number(r[7]) || 0,
    sureDk: Number(r[8]) || 0,
    tur: r[9],
    oturum: r[10],
    onPlanSn: Number(r[11]) || 0,
    sonuc: r[12],
    urun: r[13],
    yer: r[14],
  }));

  // daily series
  const gunluk = Object.fromEntries(
    takvim.map((t) => [t, { aktif: 0, yeni: 0, oturum: 0, sureSn: 0 }]),
  );
  for (const [, gunlerListesi, ilk] of kisiler) {
    for (const t of gunlerListesi) if (gunluk[t]) gunluk[t].aktif++;
    if (gunluk[ilk]) gunluk[ilk].yeni++;
  }
  for (const o of O) {
    if (!gunluk[o.gun]) continue;
    if (o.olay === "oturum_basladi") gunluk[o.gun].oturum++;
    if (o.olay === "arka_plana") gunluk[o.gun].sureSn += o.onPlanSn;
  }

  // retention by first-seen cohort day
  const tutunma = {};
  for (const [, g, ilk] of kisiler) {
    const set = new Set(g);
    const gun = (n) =>
      gunAdi(new Date(new Date(`${ilk}T12:00:00Z`).getTime() + n * 86400000));
    tutunma[ilk] ??= {
      kohort: ilk,
      kisi: 0,
      g1: 0,
      g7: 0,
      g1Olcu: gun(1) < bugun,
      g7Olcu: gun(7) < bugun,
    };
    tutunma[ilk].kisi++;
    if (set.has(gun(1))) tutunma[ilk].g1++;
    if (set.has(gun(7))) tutunma[ilk].g7++;
  }

  const pencereler = {};
  for (const p of PENCERELER) {
    const baslangic = takvim[takvim.length - p];
    const W = O.filter((o) => o.gun >= baslangic);
    const aktifKisiler = kisiler.filter(([, g]) =>
      g.some((t) => t >= baslangic),
    );

    // chapter funnel: distinct players who started / finished / quit each chapter
    const huni = {};
    for (const o of W) {
      if (!o.olay.startsWith("bolum_") || o.bolum == null) continue;
      const h = (huni[o.bolum] ??= {
        bolum: Number(o.bolum),
        basladi: new Set(),
        bitti: new Set(),
        birakti: new Set(),
        dk: [],
      });
      if (o.olay === "bolum_basladi") h.basladi.add(o.kisi);
      if (o.olay === "bolum_bitti") {
        h.bitti.add(o.kisi);
        if (o.sureDk) h.dk.push(o.sureDk);
      }
      if (o.olay === "bolum_birakildi") h.birakti.add(o.kisi);
    }

    // stages: reach, pass, quit, active time, mistakes, stuck, hints
    const asama = {};
    const anahtar = (o) => `${o.bolum}|${o.asama}`;
    for (const o of W) {
      if (o.asama == null || o.bolum == null) continue;
      const a = (asama[anahtar(o)] ??= {
        bolum: Number(o.bolum),
        asama: String(o.asama),
        ulasan: new Set(),
        gecen: new Set(),
        birakan: new Set(),
        sn: [],
        hata: [],
        takilan: new Set(),
        ipucu: 0,
        hataOlay: 0,
      });
      if (o.olay === "asama_basladi") a.ulasan.add(o.kisi);
      if (o.olay === "asama_bitti") {
        a.gecen.add(o.kisi);
        a.sn.push(o.aktifSn);
        a.hata.push(o.hata);
      }
      if (o.olay === "asama_birakildi") a.birakan.add(o.kisi);
      if (o.olay === "takildi") a.takilan.add(o.kisi);
      if (o.olay === "ipucu") a.ipucu++;
      if (o.olay === "hata") a.hataOlay++;
    }

    // session length: foreground seconds per (player, session number)
    const oturumlar = {};
    for (const o of W)
      if (o.olay === "arka_plana")
        oturumlar[`${o.kisi}|${o.oturum}`] =
          (oturumlar[`${o.kisi}|${o.oturum}`] ?? 0) + o.onPlanSn;
    const kova = [
      ["1 dk altı", 60],
      ["1-3 dk", 180],
      ["3-10 dk", 600],
      ["10-30 dk", 1800],
      ["30 dk üstü", Infinity],
    ];
    const dagilim = kova.map(([ad]) => ({ ad, adet: 0 }));
    for (const s of Object.values(oturumlar))
      dagilim[kova.findIndex(([, ust]) => s < ust)].adet++;

    const say = (f) => W.filter(f).length;
    const ulke = {},
      cihaz = {},
      dil = {},
      hataTur = {};
    for (const k of aktifKisiler) {
      ulke[k[3] ?? "?"] = (ulke[k[3] ?? "?"] ?? 0) + 1;
      cihaz[k[4] ?? "?"] = (cihaz[k[4] ?? "?"] ?? 0) + 1;
      dil[k[6] ?? "?"] = (dil[k[6] ?? "?"] ?? 0) + 1;
    }
    for (const o of W)
      if (o.olay === "hata")
        hataTur[o.tur ?? "?"] = (hataTur[o.tur ?? "?"] ?? 0) + 1;
    const oturumSureleri = Object.values(oturumlar);

    pencereler[p] = {
      oyuncu: aktifKisiler.length,
      yeniOyuncu: kisiler.filter(([, , ilk]) => ilk >= baslangic).length,
      oturum: oturumSureleri.length,
      ortOturumSn: ort(oturumSureleri),
      toplamSaat: oturumSureleri.reduce((a, b) => a + b, 0) / 3600,
      huni: Object.values(huni)
        .sort((a, b) => a.bolum - b.bolum)
        .map((h) => ({
          bolum: h.bolum,
          basladi: h.basladi.size,
          bitti: h.bitti.size,
          birakti: h.birakti.size,
          ortDk: ort(h.dk),
        })),
      asamalar: Object.values(asama)
        .sort((a, b) => a.bolum - b.bolum)
        .map((a) => ({
          bolum: a.bolum,
          asama: a.asama,
          ulasan: a.ulasan.size,
          gecen: a.gecen.size,
          birakan: a.birakan.size,
          ortSn: ort(a.sn),
          ortHata: ort(a.hata),
          takilan: a.takilan.size,
          ipucu: a.ipucu,
          hata: a.hataOlay,
        })),
      oturumDagilim: dagilim,
      ulkeler: sirala(ulke),
      cihazlar: sirala(cihaz).slice(0, 8),
      diller: sirala(dil),
      hatalar: sirala(hataTur),
      gelir: {
        gecisReklami: say((o) => o.olay === "reklam_gecis"),
        odulluIstek: say((o) => o.olay === "reklam_odullu_istek"),
        odulluIzlendi: say(
          (o) => o.olay === "reklam_odullu_sonuc" && o.sonuc === "odul",
        ),
        dukkanAcilis: say((o) => o.olay === "dukkan"),
        reklamsizOneri: say((o) => o.olay === "reklamsiz_oneri"),
        satinBasla: say((o) => o.olay === "satin_basla"),
        satinSonuc: sirala(
          W.filter((o) => o.olay === "satin_sonuc").reduce(
            (n, o) => (
              (n[`${o.urun} · ${o.sonuc}`] =
                (n[`${o.urun} · ${o.sonuc}`] ?? 0) + 1),
              n
            ),
            {},
          ),
        ),
      },
    };
  }

  return {
    gunluk,
    pencereler,
    tutunma: Object.values(tutunma).sort((a, b) =>
      a.kohort < b.kohort ? 1 : -1,
    ),
    toplamOyuncu: kisiler.length,
    ilkGun: kisiler.reduce((m, k) => (k[2] < m ? k[2] : m), bugun),
  };
}
