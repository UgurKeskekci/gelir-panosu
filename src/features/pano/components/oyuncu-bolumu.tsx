"use client";

import { bayrak, kisaTarih, sayi, sure, ulke, yuzde } from "../lib/hesap";
import type { PostHogPencere, PostHogVeri } from "../types";
import { Bos, CubukListe, Kart, Kutu, Tablo } from "./parcalar";
import { YiginGrafik } from "./yigin-grafik";

const RENK = "var(--seri-1)";

// event ids are ASCII; show them with Turkish letters
const ADLAR: Record<string, string> = {
  sifre: "Şifre",
  kapi: "Kapı",
  dusun: "Düşün",
  dis: "Dış",
  ic: "İç",
  yuru: "Yürü",
  saatci: "Saatçi",
  saatAyar: "Saat ayarı",
  cekmece: "Çekmece",
  calisma: "Çalışma",
  kasaIc: "Kasa içi",
  hol: "Hol",
  yakalandi: "Yakalandı",
  cark: "Çark",
  birakti: "Bıraktı",
};
const ad = (s: string) =>
  ADLAR[s] ??
  s.charAt(0).toLocaleUpperCase("tr-TR") + s.slice(1).replaceAll("_", " ");

// higher = players struggle more here
function zorluk(a: PostHogPencere["asamalar"][number]) {
  return (
    a.birakan * 4 + a.takilan * 2 + a.ipucu + (a.ortHata ?? 0) * a.ulasan * 0.5
  );
}

export function OyuncuBolumu({
  veri,
  donem,
  gunler: tumGunler,
}: {
  veri: PostHogVeri;
  donem: number;
  gunler: string[];
}) {
  // measurement started recently: skip the empty days before it, but keep at least a week on the chart
  const bas = [
    veri.ilkGun,
    tumGunler[Math.max(0, tumGunler.length - 7)],
  ].sort()[0];
  const gunler = tumGunler.filter((g) => g >= bas);
  const p = veri.pencereler[String(donem)];
  if (!p) return <Bos>Bu dönem için oyun içi veri yok</Bos>;

  const takilma = [...p.asamalar]
    .filter((a) => a.ulasan > 0)
    .sort((a, b) => zorluk(b) - zorluk(a))
    .slice(0, 10);
  const g = p.gelir;
  const satinToplam = g.satinSonuc.reduce((s, x) => s + x.adet, 0);
  const cihazVar = p.cihazlar.some((c) => c.ad !== "?");

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kutu
          ad="Oyuncu"
          deger={sayi(p.oyuncu)}
          alt={`${sayi(p.yeniOyuncu)} yeni`}
        />
        <Kutu
          ad="Oturum"
          deger={sayi(p.oturum)}
          alt={
            p.oyuncu ? `kişi başı ${sayi(p.oturum / p.oyuncu, 1)}` : undefined
          }
        />
        <Kutu ad="Ortalama oturum" deger={sure(p.ortOturumSn)} />
        <Kutu
          ad="Toplam oyun süresi"
          deger={`${sayi(p.toplamSaat, 1)} sa`}
          alt={
            p.oyuncu
              ? `kişi başı ${sure((p.toplamSaat * 3600) / p.oyuncu)}`
              : undefined
          }
        />
      </div>

      <Kart
        baslik="Günlük aktif oyuncu"
        aciklama="Oyun içi ölçüm, gerçek cihazlar (test ve simülatör hariç)"
      >
        <YiginGrafik
          gunler={gunler}
          seriler={[{ id: "aktif", ad: "Aktif oyuncu", renk: RENK }]}
          deger={(gun) => veri.gunluk[gun]?.aktif ?? 0}
          bicim={(n) => sayi(n)}
          tamSayi
          yukseklik={150}
        />
      </Kart>

      <div className="grid gap-4 lg:grid-cols-2">
        <Kart
          baslik="Bölüm hunisi"
          aciklama="Başlayanların kaçı bölümü bitirdi"
        >
          {p.huni.length ? (
            <ul className="space-y-3">
              {p.huni.map((b) => {
                const oran = b.basladi ? b.bitti / b.basladi : 0;
                return (
                  <li key={b.bolum} className="text-[13px]">
                    <div className="mb-1 flex justify-between gap-3">
                      <span className="text-metin">Bölüm {b.bolum}</span>
                      <span className="text-metin-2">
                        {sayi(b.basladi)} başladı · {sayi(b.bitti)} bitirdi
                        <span className="text-metin ml-1.5">{yuzde(oran)}</span>
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-white/[0.06]">
                      <div
                        className="h-2 rounded-full"
                        style={{ width: `${oran * 100}%`, background: RENK }}
                      />
                    </div>
                    <p className="text-metin-3 mt-1 text-xs">
                      {b.birakti
                        ? `${sayi(b.birakti)} kişi bölümü en az bir kez yarıda bıraktı`
                        : "Yarıda bırakan yok"}
                      {b.ortDk != null &&
                        ` · bitirenler ortalama ${sayi(b.ortDk, 1)} dk`}
                    </p>
                  </li>
                );
              })}
            </ul>
          ) : (
            <Bos>Henüz bölüm verisi yok</Bos>
          )}
        </Kart>

        <Kart
          baslik="Oturum süresi"
          aciklama="Oturumların süreye göre dağılımı"
        >
          <CubukListe satirlar={p.oturumDagilim} renk={RENK} />
          <div className="mt-5">
            <h3 className="text-metin-2 mb-2.5 text-[13px] font-medium">
              Hata türleri (yanlış deneme)
            </h3>
            <CubukListe
              satirlar={p.hatalar.map((h) => ({ ad: ad(h.ad), adet: h.adet }))}
              renk={RENK}
              bicim={sayi}
            />
          </div>
        </Kart>
      </div>

      <Kart
        baslik="Takılma noktaları"
        aciklama="Bırakma, takılma, ipucu ve hata sayısına göre en zor 10 aşama"
      >
        {takilma.length ? (
          <Tablo>
            <thead>
              <tr>
                <th>Aşama</th>
                <th className="text-right">Ulaşan</th>
                <th className="text-right">Geçen</th>
                <th className="text-right">Bırakan</th>
                <th className="text-right">Ort. süre</th>
                <th className="text-right">Ort. hata</th>
                <th className="text-right">Takılan</th>
                <th className="text-right">İpucu</th>
              </tr>
            </thead>
            <tbody>
              {takilma.map((a) => (
                <tr key={`${a.bolum}-${a.asama}`}>
                  <td className="text-metin">
                    <span className="text-metin-3 mr-1.5">B{a.bolum}</span>
                    {ad(a.asama)}
                  </td>
                  <td className="text-right">{sayi(a.ulasan)}</td>
                  <td className="text-right">
                    {sayi(a.gecen)}{" "}
                    <span className="text-metin-3">
                      {yuzde(a.ulasan ? a.gecen / a.ulasan : null)}
                    </span>
                  </td>
                  <td
                    className={
                      a.birakan
                        ? "text-kotu text-right"
                        : "text-metin-3 text-right"
                    }
                  >
                    {sayi(a.birakan)}
                  </td>
                  <td className="text-right">{sure(a.ortSn)}</td>
                  <td className="text-right">
                    {a.ortHata == null ? "–" : sayi(a.ortHata, 1)}
                  </td>
                  <td className="text-right">{sayi(a.takilan)}</td>
                  <td className="text-right">{sayi(a.ipucu)}</td>
                </tr>
              ))}
            </tbody>
          </Tablo>
        ) : (
          <Bos>Henüz aşama verisi yok</Bos>
        )}
      </Kart>

      <div className="grid gap-4 lg:grid-cols-3">
        <Kart baslik="Para kazanma olayları" aciklama="Oyun içinden">
          <dl className="space-y-2 text-[13px]">
            {[
              ["Geçiş reklamı gösterildi", sayi(g.gecisReklami)],
              [
                "Ödüllü reklam izlendi",
                `${sayi(g.odulluIzlendi)} / ${sayi(g.odulluIstek)} istek`,
              ],
              ["Dükkan açıldı", sayi(g.dukkanAcilis)],
              ["Reklamsız önerisi gösterildi", sayi(g.reklamsizOneri)],
              ["Satın alma başlatıldı", sayi(g.satinBasla)],
              [
                "Satın alma sonuçlandı",
                satinToplam
                  ? g.satinSonuc.map((s) => `${s.ad} ${s.adet}`).join(", ")
                  : "0",
              ],
            ].map(([k, v]) => (
              <div
                key={k}
                className="border-cizgi flex justify-between gap-3 border-b pb-2 last:border-0"
              >
                <dt className="text-metin-2">{k}</dt>
                <dd className="text-metin text-right font-medium">{v}</dd>
              </div>
            ))}
          </dl>
        </Kart>

        <Kart baslik="Oyuncuların ülkesi" aciklama="Oyun içi ölçüm">
          <CubukListe
            satirlar={p.ulkeler.slice(0, 8).map((u) => ({
              ad: `${bayrak(u.ad)} ${ulke(u.ad)}`.trim(),
              adet: u.adet,
            }))}
            renk={RENK}
          />
        </Kart>

        <Kart
          baslik={cihazVar ? "Cihaz ve dil" : "Oyun dili"}
          aciklama="Oyun içi ölçüm"
        >
          <CubukListe
            satirlar={p.diller.map((d) => ({
              ad:
                d.ad === "cihaz" ? "Cihaz dili (otomatik)" : d.ad.toUpperCase(),
              adet: d.adet,
            }))}
            renk={RENK}
          />
          {cihazVar && (
            <div className="mt-4">
              <CubukListe satirlar={p.cihazlar.slice(0, 6)} renk={RENK} />
            </div>
          )}
        </Kart>
      </div>

      <Kart
        baslik="Tutunma"
        aciklama="İlk açtığı günden 1 ve 7 gün sonra geri gelenler"
      >
        {veri.tutunma.length ? (
          <Tablo>
            <thead>
              <tr>
                <th>İlk gün</th>
                <th className="text-right">Kişi</th>
                <th className="text-right">1. gün</th>
                <th className="text-right">7. gün</th>
              </tr>
            </thead>
            <tbody>
              {veri.tutunma.slice(-14).map((t) => (
                <tr key={t.kohort}>
                  <td>{kisaTarih(t.kohort)}</td>
                  <td className="text-right">{sayi(t.kisi)}</td>
                  <td className="text-right">
                    {t.g1Olcu ? (
                      yuzde(t.kisi ? t.g1 / t.kisi : null)
                    ) : (
                      <span className="text-metin-3">bekleniyor</span>
                    )}
                  </td>
                  <td className="text-right">
                    {t.g7Olcu ? (
                      yuzde(t.kisi ? t.g7 / t.kisi : null)
                    ) : (
                      <span className="text-metin-3">bekleniyor</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </Tablo>
        ) : (
          <Bos>Henüz kohort yok</Bos>
        )}
      </Kart>
    </div>
  );
}
