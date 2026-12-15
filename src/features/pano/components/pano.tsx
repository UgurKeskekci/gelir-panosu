"use client";

import { useMemo, useState } from "react";

import {
  bayrak,
  bugunIst,
  degisim,
  donemGunleri,
  formatTablosu,
  gunEkle,
  gunlukTablo,
  kisaTarih,
  para,
  paraCevir,
  sayi,
  topla,
  ulke,
  oyunRenkleri,
  ulkeTablosu,
  yuzde,
} from "../lib/hesap";
import type {
  AnalitikVeri,
  Donem,
  KaynakAdi,
  Ozet,
  ParaBirimi,
} from "../types";
import { GenelGoz, GizlilikSaglayici } from "./gizli";
import { OyuncuBolumu } from "./oyuncu-bolumu";
import {
  Bos,
  DonemToplami,
  Kart,
  Kutu,
  Nokta,
  Secici,
  Tablo,
} from "./parcalar";
import { YenileDugmesi } from "./yenile-dugmesi";
import { YiginGrafik } from "./yigin-grafik";

const KAYNAK_ADI: Record<KaynakAdi, string> = {
  magaza: "App Store (puan, sürüm)",
  asc: "App Store Connect satış",
  admob: "AdMob",
  revenuecat: "RevenueCat",
  analitik: "App Store analitik",
  posthog: "PostHog (oyun içi)",
};

const saat = (iso: string) =>
  new Intl.DateTimeFormat("tr-TR", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Istanbul",
  }).format(new Date(iso));

export function Pano({ ozet }: { ozet: Ozet }) {
  return (
    <GizlilikSaglayici>
      <PanoIcerik ozet={ozet} />
    </GizlilikSaglayici>
  );
}

function PanoIcerik({ ozet }: { ozet: Ozet }) {
  const OYUN_RENK = useMemo(() => oyunRenkleri(ozet.oyunlar), [ozet]);
  const [oyun, setOyun] = useState<string>("hepsi");
  const [donem, setDonem] = useState<Donem>(30);
  const [birim, setBirim] = useState<ParaBirimi>("TRY");
  const [tumUlkeler, setTumUlkeler] = useState(false);

  const gunluk = useMemo(() => gunlukTablo(ozet), [ozet]);
  const kur = ozet.kaynaklar.admob?.kur ?? null;
  const bugun = bugunIst(new Date(ozet.olusturma));
  const dun = gunEkle(bugun, -1);
  const ilkVeriGunu = gunEkle(bugun, -(ozet.gunSayisi - 1));

  const secili = ozet.oyunlar.filter((o) => oyun === "hepsi" || o.id === oyun);
  const ids = secili.map((o) => o.id);
  const gunler = donemGunleri(dun, donem);
  const onceki = donemGunleri(gunEkle(dun, -donem), donem);
  const oncekiVar = onceki[0] >= ilkVeriGunu;

  const s = topla(gunluk, gunler, ids);
  const o = oncekiVar ? topla(gunluk, onceki, ids) : null;
  const pc = (usd: number) => paraCevir(usd, birim, kur);
  const p = (usd: number, kisa = false) => para(pc(usd), birim, kisa);

  const seriler = secili.map((x) => ({
    id: x.id,
    ad: x.ad,
    renk: OYUN_RENK[x.id],
  }));
  const gunSet = new Set(gunler);
  const ulkeler = ulkeTablosu(ozet, gunSet, secili);
  const formatlar = formatTablosu(ozet, gunSet, secili);
  // in-game section: the first game that sends PostHog chapter events
  const kpOyun = ozet.oyunlar.find(
    (x) => x.posthog && ozet.kaynaklar.posthog?.[x.id],
  );
  const kp = kpOyun ? ozet.kaynaklar.posthog?.[kpOyun.id] : undefined;
  const kpSecili = kpOyun ? ids.includes(kpOyun.id) : false;

  const gelir = s.reklam + s.iap;
  // one color for the KPI trend lines: the game's own when a single game is selected
  const vurgu = secili.length === 1 ? OYUN_RENK[secili[0].id] : "var(--seri-1)";
  const gunSeri = (
    f: (g: NonNullable<(typeof gunluk)[string]>[string]) => number,
  ) =>
    gunler.map((t) =>
      ids.reduce((a, id) => {
        const g = gunluk[t]?.[id];
        return a + (g ? f(g) : 0);
      }, 0),
    );
  const donemAdi = `${donem} günde`;
  const ecpm = s.gosterim ? (s.reklam / s.gosterim) * 1000 : null;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[26px] leading-tight font-semibold tracking-tight">
            Gelir Panosu
          </h1>
          <p className="text-metin-3 mt-1.5 text-[13px]">
            {ozet.sabit ? "Sabit veri" : "Son güncelleme"}{" "}
            {saat(ozet.olusturma)} · Mağaza ve gelir rakamları dünle biten tam
            günler ({kisaTarih(gunler[0])} – {kisaTarih(dun)})
          </p>
        </div>
        <div className="flex items-center gap-3">
          <GenelGoz />
          {!ozet.ornek && !ozet.sabit && (
            <YenileDugmesi olusturma={ozet.olusturma} />
          )}
        </div>
      </header>

      {ozet.ornek && (
        <div
          role="note"
          className="border-uyari/40 bg-uyari/10 text-uyari mb-5 rounded-xl border px-4 py-3 text-[13px]"
        >
          <b className="font-semibold">ÖRNEK VERİ.</b> Bu rakamlar uydurma
          oyunlara ait, gerçek bir hesaba bağlı değil. Kendi verinizi görmek
          için <code>npm run kurulum</code> ve <code>npm run topla</code>{" "}
          çalıştırın.
        </div>
      )}
      {ozet.sabit && (
        <div
          role="note"
          className="border-cizgi bg-yuzey text-metin-2 mb-5 rounded-xl border px-4 py-3 text-[13px]"
        >
          {ozet.sabit.not}
        </div>
      )}

      <div className="border-cizgi bg-zemin/90 sticky top-0 z-20 -mx-4 mb-5 flex flex-wrap items-center gap-2 border-b px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6">
        <Secici
          etiket="Oyun"
          deger={oyun}
          degistir={setOyun}
          secenekler={[
            { deger: "hepsi", ad: "Tüm oyunlar" },
            ...ozet.oyunlar.map((x) => ({
              deger: x.id,
              ad: (
                <>
                  <Nokta renk={OYUN_RENK[x.id]} />
                  {x.ad}
                </>
              ),
            })),
          ]}
        />
        <Secici
          etiket="Dönem"
          deger={donem}
          degistir={setDonem}
          secenekler={[
            { deger: 7, ad: "7 gün" },
            { deger: 30, ad: "30 gün" },
            { deger: 90, ad: "90 gün" },
          ]}
        />
        <Secici
          etiket="Para birimi"
          deger={birim}
          degistir={setBirim}
          secenekler={[
            { deger: "TRY", ad: "₺" },
            { deger: "USD", ad: "$" },
          ]}
        />
        {birim === "TRY" && kur && (
          <span className="text-metin-3 ml-auto text-[13px]">
            1 $ = {sayi(kur, 2)} ₺ (AdMob kuru)
          </span>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Kutu
          renk={vurgu}
          seri={gunSeri((g) => g.reklam + g.iap)}
          ad="Toplam gelir"
          deger={p(gelir)}
          degisim={o ? degisim(gelir, o.reklam + o.iap) : null}
        />
        <Kutu
          renk={vurgu}
          seri={gunSeri((g) => g.reklam)}
          ad="Reklam geliri"
          deger={p(s.reklam)}
          degisim={o ? degisim(s.reklam, o.reklam) : null}
          alt={ecpm != null ? `eCPM ${p(ecpm)}` : undefined}
        />
        <Kutu
          renk={vurgu}
          seri={gunSeri((g) => g.iap)}
          ad="Satın alma geliri"
          deger={p(s.iap)}
          degisim={o ? degisim(s.iap, o.iap) : null}
          alt={`${sayi(s.iapAdet)} satış`}
        />
        <Kutu
          renk={vurgu}
          seri={gunSeri((g) => g.indirme)}
          ad="İndirme"
          deger={sayi(s.indirme)}
          degisim={o ? degisim(s.indirme, o.indirme) : null}
          alt={`+${sayi(s.yenidenIndirme)} yeniden`}
        />
        <Kutu
          renk={vurgu}
          seri={gunSeri((g) => g.rcYeni)}
          ad="Yeni kullanıcı"
          deger={sayi(s.rcYeni)}
          degisim={o ? degisim(s.rcYeni, o.rcYeni) : null}
        />
        <Kutu
          renk={vurgu}
          seri={gunSeri((g) => g.gosterim)}
          ad="Reklam gösterimi"
          deger={sayi(s.gosterim)}
          degisim={o ? degisim(s.gosterim, o.gosterim) : null}
          alt={s.istek ? `istek ${yuzde(s.gosterim / s.istek)}` : undefined}
        />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Kart
          baslik="Günlük gelir"
          aciklama="Reklam (AdMob) ve satın alma (RevenueCat)"
          sag={<DonemToplami deger={p(gelir)} alt={donemAdi} />}
        >
          <YiginGrafik
            gunler={gunler}
            seriler={seriler}
            deger={(g, id) =>
              pc((gunluk[g]?.[id]?.reklam ?? 0) + (gunluk[g]?.[id]?.iap ?? 0))
            }
            bicim={(n) => para(n, birim, true)}
          />
        </Kart>
        <Kart
          baslik="Günlük indirme"
          aciklama="İlk indirmeler (App Store Connect)"
          sag={<DonemToplami deger={sayi(s.indirme)} alt={donemAdi} />}
        >
          <YiginGrafik
            gunler={gunler}
            seriler={seriler}
            deger={(g, id) => gunluk[g]?.[id]?.indirme ?? 0}
            bicim={(n) => sayi(n)}
            tamSayi
          />
        </Kart>
      </div>

      <Kart className="mt-4" baslik="Oyunlar" aciklama="Seçili dönemde">
        <Tablo>
          <thead>
            <tr>
              <th>Oyun</th>
              <th>Sürüm</th>
              <th className="text-right">Puan</th>
              <th className="text-right">İndirme</th>
              <th className="text-right">Yeni kullanıcı</th>
              <th className="text-right">Ort. günlük aktif</th>
              <th className="text-right">Reklam geliri</th>
              <th className="text-right">Satın alma</th>
              <th className="text-right">Gösterim</th>
              <th className="text-right">eCPM</th>
            </tr>
          </thead>
          <tbody>
            {secili.map((x) => {
              const t = topla(gunluk, gunler, [x.id]);
              const m = ozet.kaynaklar.magaza?.[x.id];
              const puan = m?.tr?.puanSayisi
                ? `${sayi(m.tr.puan ?? 0, 1)} (${m.tr.puanSayisi})`
                : "–";
              return (
                <tr key={x.id}>
                  <td>
                    <span className="text-metin flex items-center gap-2 font-medium">
                      <Nokta renk={OYUN_RENK[x.id]} />
                      {x.ad}
                    </span>
                  </td>
                  <td className="text-metin-2">
                    {m?.surum ? (
                      <>
                        {m.surum}
                        {m.surumTarihi && (
                          <span className="text-metin-3 ml-1.5">
                            {kisaTarih(m.surumTarihi.slice(0, 10))}
                          </span>
                        )}
                      </>
                    ) : (
                      <span className="text-metin-3">mağazada yok</span>
                    )}
                  </td>
                  <td className="text-right">{puan}</td>
                  <td className="text-right">{sayi(t.indirme)}</td>
                  <td className="text-right">{sayi(t.rcYeni)}</td>
                  <td className="text-right">
                    {sayi(t.rcAktif / gunler.length, 1)}
                  </td>
                  <td className="text-metin text-right font-medium">
                    {p(t.reklam)}
                  </td>
                  <td className="text-right">{p(t.iap)}</td>
                  <td className="text-right">{sayi(t.gosterim)}</td>
                  <td className="text-right">
                    {t.gosterim ? p((t.reklam / t.gosterim) * 1000) : "–"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </Tablo>
      </Kart>

      <div className="mt-4 grid gap-4 lg:grid-cols-5">
        <Kart
          className="lg:col-span-3"
          baslik="Ülkeler"
          aciklama="İndirme App Store Connect'ten, reklam AdMob'dan"
          sag={
            ulkeler.length > 12 && (
              <button
                type="button"
                onClick={() => setTumUlkeler((v) => !v)}
                className="text-metin-2 hover:text-metin text-[13px]"
              >
                {tumUlkeler ? "İlk 12" : `Tümü (${ulkeler.length})`}
              </button>
            )
          }
        >
          {ulkeler.length ? (
            <Tablo>
              <thead>
                <tr>
                  <th>Ülke</th>
                  <th className="text-right">İndirme</th>
                  <th className="text-right">Satış</th>
                  <th className="text-right">Gösterim</th>
                  <th className="text-right">Reklam geliri</th>
                </tr>
              </thead>
              <tbody>
                {(tumUlkeler ? ulkeler : ulkeler.slice(0, 12)).map((u) => (
                  <tr key={u.kod}>
                    <td className="text-metin">
                      <span className="flex items-center gap-2">
                        <span
                          aria-hidden
                          className="w-5 text-base leading-none"
                        >
                          {bayrak(u.kod)}
                        </span>
                        {ulke(u.kod)}
                      </span>
                    </td>
                    <td className="text-right">{sayi(u.indirme)}</td>
                    <td className="text-right">{sayi(u.iapAdet)}</td>
                    <td className="text-right">{sayi(u.gosterim)}</td>
                    <td className="text-metin text-right font-medium">
                      {p(u.reklam)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </Tablo>
          ) : (
            <Bos>Bu dönemde ülke verisi yok</Bos>
          )}
        </Kart>

        <div className="space-y-4 lg:col-span-2">
          <Kart baslik="Reklam biçimleri" aciklama="AdMob">
            {formatlar.length ? (
              <Tablo>
                <thead>
                  <tr>
                    <th>Biçim</th>
                    <th className="text-right">Gösterim</th>
                    <th className="text-right">Tıklama</th>
                    <th className="text-right">Gelir</th>
                    <th className="text-right">eCPM</th>
                  </tr>
                </thead>
                <tbody>
                  {formatlar.map((f) => (
                    <tr key={f.ad}>
                      <td className="text-metin">{f.ad}</td>
                      <td className="text-right">{sayi(f.gosterim)}</td>
                      <td className="text-right">{sayi(f.tiklama)}</td>
                      <td className="text-right">{p(f.reklam)}</td>
                      <td className="text-right">
                        {f.gosterim ? p((f.reklam / f.gosterim) * 1000) : "–"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Tablo>
            ) : (
              <Bos>Bu dönemde reklam gösterimi yok</Bos>
            )}
          </Kart>
          <Kart
            baslik="Günlük yeni kullanıcı"
            aciklama="RevenueCat, uygulamayı ilk açanlar"
            sag={<DonemToplami deger={sayi(s.rcYeni)} alt={donemAdi} />}
          >
            <YiginGrafik
              gunler={gunler}
              seriler={seriler}
              deger={(g, id) => gunluk[g]?.[id]?.rcYeni ?? 0}
              bicim={(n) => sayi(n)}
              tamSayi
              yukseklik={150}
            />
          </Kart>
        </div>
      </div>

      <AnalitikKarti ozet={ozet} ids={ids} gunSet={gunSet} />

      {kpOyun && (
        <section className="mt-10">
          <div className="mb-4 flex items-center gap-2.5">
            <Nokta renk={OYUN_RENK[kpOyun.id]} />
            <h2 className="text-lg font-semibold tracking-tight">
              {kpOyun.ad} · oyun içi davranış
            </h2>
          </div>
          {!kpSecili ? (
            <Kart>
              <Bos>
                Oyun içi ölçüm (PostHog) şimdilik yalnız {kpOyun.ad} oyununda
                var. Görmek için üstten bu oyunu ya da tüm oyunları seçin.
              </Bos>
            </Kart>
          ) : kp ? (
            <OyuncuBolumu
              veri={kp}
              donem={donem}
              gunler={donemGunleri(bugun, donem)}
            />
          ) : (
            <Kart>
              <Bos>PostHog verisi alınamadı</Bos>
            </Kart>
          )}
          {kpSecili && kp && (
            <p className="text-metin-3 mt-2 text-xs">
              Oyun içi ölçüm {kisaTarih(kp.ilkGun)} tarihinde başladı; bu bölüm
              bugünü de içerir.
            </p>
          )}
        </section>
      )}

      <footer className="border-cizgi mt-10 border-t pt-5">
        <h2 className="text-metin-2 mb-2.5 text-[13px] font-medium">
          Veri kaynakları
        </h2>
        <ul className="grid gap-x-6 gap-y-1.5 text-xs sm:grid-cols-2 lg:grid-cols-3">
          {(Object.keys(KAYNAK_ADI) as KaynakAdi[]).map((k) => {
            const d = ozet.durum[k];
            const bekliyor =
              k === "analitik" &&
              d?.tamam &&
              Object.values(ozet.kaynaklar.analitik ?? {}).every(
                (v) => v.durum === "talep-yok" || analitikBos(v),
              );
            return (
              <li key={k} className="flex items-center gap-2">
                <span
                  aria-hidden
                  className={`size-1.5 rounded-full ${d && !d.tamam && d.hata === "ayarlanmadı" ? "bg-metin-3" : bekliyor ? "bg-uyari" : d?.tamam ? "bg-iyi" : d ? "bg-kotu" : "bg-metin-3"}`}
                />
                <span className="text-metin-2">{KAYNAK_ADI[k]}</span>
                <span className="text-metin-3 truncate">
                  {d && !d.tamam && d.hata === "ayarlanmadı"
                    ? "ayarlanmadı"
                    : bekliyor
                      ? Object.values(ozet.kaynaklar.analitik ?? {}).some(
                          (v) => v.durum === "hazir",
                        )
                        ? "Apple raporu hazırlıyor"
                        : "rapor talebi bekliyor"
                      : !d
                        ? "çalışmadı"
                        : d.tamam
                          ? saat(d.zaman)
                          : `hata: ${d.hata}`}
                </span>
              </li>
            );
          })}
        </ul>
      </footer>
    </div>
  );
}

function AnalitikKarti({
  ozet,
  ids,
  gunSet,
}: {
  ozet: Ozet;
  ids: string[];
  gunSet: Set<string>;
}) {
  const veriler = ids
    .map((id) => ozet.kaynaklar.analitik?.[id])
    .filter((v) => v != null);
  const hazir = veriler.filter((v) => v.durum === "hazir");
  const dolu = hazir.filter((v) => !analitikBos(v));

  // request is open but Apple has not delivered a report yet: say so instead of showing zeros
  if (hazir.length && !dolu.length) {
    return (
      <Kart
        className="mt-4"
        baslik="Silme, oturum ve mağaza görüntülenmesi"
        sag={
          <span className="bg-uyari/15 text-uyari rounded-full px-2 py-0.5 text-xs font-medium">
            Hazırlanıyor
          </span>
        }
      >
        <p className="text-metin-2 text-[13px] leading-relaxed">
          Rapor talebi açık. Apple ilk raporları 1-2 gün içinde hazırlar;
          gelince silme, oturum ve mağaza görüntülenmesi burada kendiliğinden
          görünür.
        </p>
      </Kart>
    );
  }

  if (!hazir.length) {
    return (
      <Kart
        className="mt-4"
        baslik="Silme, oturum ve mağaza görüntülenmesi"
        sag={
          <span className="bg-uyari/15 text-uyari rounded-full px-2 py-0.5 text-xs font-medium">
            Bekliyor
          </span>
        }
      >
        <p className="text-metin-2 text-[13px] leading-relaxed">
          Bu veriler App Store Connect Analytics raporlarından gelir. Raporların
          bir kez açılması gerekiyor ve bunu yalnız Admin yetkili bir API
          anahtarı yapabilir. Anahtar oluşunca{" "}
          <code className="text-metin">npm run asc-talep</code> çalıştırılır;
          Apple ilk raporları 1-2 gün içinde hazırlar, sonra pano silme, oturum
          ve mağaza görüntülenmesini kendiliğinden gösterir.
        </p>
      </Kart>
    );
  }

  let kurulum = 0;
  let silme = 0;
  let oturum = 0;
  let sure = 0;
  let gosterim = 0;
  let sayfa = 0;
  for (const v of dolu) {
    for (const [t, , olay, n] of v.kurulum)
      if (gunSet.has(t)) {
        if (olay === "silme") silme += n;
        else kurulum += n;
      }
    for (const [t, , n, sn] of v.oturum)
      if (gunSet.has(t)) {
        oturum += n;
        sure += sn;
      }
    for (const [t, , olay, n] of v.kesif)
      if (gunSet.has(t)) {
        if (olay === "gosterim") gosterim += n;
        if (olay === "sayfa") sayfa += n;
      }
  }
  return (
    <Kart
      className="mt-4"
      baslik="Silme, oturum ve mağaza görüntülenmesi"
      aciklama="App Store Connect Analytics"
    >
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Kutu ad="Kurulum" deger={sayi(kurulum)} />
        <Kutu
          ad="Silme"
          deger={sayi(silme)}
          alt={kurulum ? `kuruluma oranı ${yuzde(silme / kurulum)}` : undefined}
        />
        <Kutu ad="Oturum" deger={sayi(oturum)} />
        <Kutu
          ad="Ort. oturum"
          deger={oturum ? `${sayi(sure / oturum / 60, 1)} dk` : "–"}
        />
        <Kutu ad="Mağaza gösterimi" deger={sayi(gosterim)} />
        <Kutu
          ad="Sayfa görüntülenmesi"
          deger={sayi(sayfa)}
          alt={sayfa ? `indirme ${yuzde(kurulum / sayfa)}` : undefined}
        />
      </div>
    </Kart>
  );
}

function analitikBos(v: AnalitikVeri) {
  return (
    v.durum === "hazir" &&
    !v.kurulum.length &&
    !v.oturum.length &&
    !v.kesif.length
  );
}
