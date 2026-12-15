# Gelir Panosu

Mobil oyunlarınızın reklam gelirini, satın almalarını, indirmelerini ve oyun içi davranışını tek ekranda gösteren pano.
Kendi bilgisayarınızda çalışır. API anahtarlarınız tarayıcıya hiç gitmez.

| Kaynak            | Ne getirir                                                             |
| ----------------- | ---------------------------------------------------------------------- |
| AdMob             | reklam geliri, gösterim, istek, tıklama (ülke ve reklam biçimine göre) |
| App Store Connect | indirme, yeniden indirme, uygulama içi satış, silme, oturum            |
| RevenueCat        | satın alma geliri, yeni ve aktif kullanıcı                             |
| PostHog           | oyuncuların hangi bölümde takıldığı, tutunma (isteğe bağlı)            |

Her kaynak isteğe bağlıdır. Yalnız AdMob'u bağlarsanız pano yalnız reklam gelirini gösterir.

## 1. Örnek veriyle hemen açın

Gereken tek şey [Node.js](https://nodejs.org) 20 ya da üstü.

```bash
git clone <bu reponun adresi> gelir-panosu
cd gelir-panosu
npm install
npm run dev
```

Tarayıcıda `http://localhost:8790` adresini açın. Hiçbir hesap bağlamadığınız için pano **örnek veriyle** açılır ve
üstte sarı bir **ÖRNEK VERİ** uyarısı görünür. Oyunlar ve rakamlar uydurmadır.

Deneyin:

- Üstten bir oyun seçin, dönemi 7, 30 ya da 90 gün yapın.
- Üst kutudaki toplam gelir ile aşağıdaki **Oyunlar** tablosundaki satırlar aynı dönemi göstermeli.
- Rakamlar başta `***` olarak gizli gelir. Bir kartın yanındaki göz yalnız o kartı açar, sağ üstteki
  **Tümünü göster** hepsini açar. Ekran kaydı alırken neyi göstereceğinizi siz seçersiniz.
  Adrese `?goster=hepsi` eklerseniz pano her şey açık başlar.

## 2. Kendi hesaplarınızı bağlayın

```bash
npm run kurulum
```

Sihirbaz oyunlarınızı ve hesap kimliklerinizi Türkçe sorar, `pano.config.json` dosyasını yazar ve hangi anahtar
dosyalarını `gizli/` klasörüne koymanız gerektiğini listeler. Boş bıraktığınız her soru atlanır. Örnek dosya:
[pano.config.example.json](pano.config.example.json).

`pano.config.json` ve `gizli/` git'e girmez. Anahtarlarınızı hiçbir zaman commit etmeyin.

### Anahtarları nereden alırım?

**AdMob**

1. [Google Cloud Console](https://console.cloud.google.com)'da bir proje açın ve **AdMob API**'yi etkinleştirin.
2. Kimlik bilgileri bölümünden **Masaüstü uygulaması** türünde bir OAuth istemcisi oluşturun ve JSON dosyasını
   `gizli/admob-istemci.json` olarak kaydedin.
3. `npm run admob-yetki` çalıştırın, çıkan adresi açıp AdMob hesabınızla izin verin. Betik `gizli/admob-token.json`
   dosyasını yazar. Yalnız okuma izni istenir.
4. Yayıncı kimliğiniz (`pub-...`) AdMob > Ayarlar > Hesap bilgileri altındadır.

**App Store Connect**

1. Kullanıcılar ve Erişim > Entegrasyonlar > App Store Connect API'den **Sales and Reports** rolünde bir anahtar
   oluşturun. `AuthKey_<KIMLIK>.p8` dosyasını `gizli/` içine koyun.
2. Issuer ID aynı sayfada, vendor numarası Ödemeler ve Mali Raporlar sayfasındadır.
3. Silme, oturum ve mağaza görüntülenmesi için Apple'ın analitik raporlarının bir kez açılması gerekir. Bunu yalnız
   **Admin** rolünde bir anahtar yapabilir: o anahtarı da `gizli/` içine koyup `npm run asc-talep -- <ADMIN_KIMLIGI>`
   çalıştırın. Apple ilk raporları 1-2 gün içinde hazırlar.

**RevenueCat**

Her proje için Project settings > API keys altından **v2, salt okunur** bir anahtar oluşturun ve sihirbazın söylediği
adla (`rc-<oyun>.key`) `gizli/` içine kaydedin.

**PostHog (isteğe bağlı)**

Oyununuz `bolum_basladi`, `bolum_bitti`, `asama_basladi` gibi bölüm olayları gönderiyorsa oyun içi bölüm açılır.
Kişisel API anahtarınızı (`query:read` izni yeterli) `gizli/posthog.key` olarak kaydedin. Olay adlarının tam listesi
[scripts/topla/posthog.mjs](scripts/topla/posthog.mjs) dosyasının başında.

### Verileri çekin

```bash
npm run topla   # bütün kaynakları çeker, veri/ozet.json dosyasını yazar
npm run dev
```

Kendi veriniz olduğunda pano örnek veriyi bırakır. **Yenile** düğmesi toplayıcıyı yeniden çalıştırır. 3 saatten eski
veri, sayfa açılınca kendini yeniler. Bir kaynak hata verirse önceki verisi kalır ve sayfanın altında hata görünür.
Ayarlamadığınız kaynaklar orada "ayarlanmadı" yazar.

## 3. Rakamlar nasıl hesaplanıyor?

- Dönemler **dünle biten tam günlerdir**, bugünün yarım günü karışmaz.
- Para birimi düğmesi doları liraya AdMob'un kendi kuruyla çevirir. Kur, son 30 günün dolar ve lira toplamından
  çıkarılır ve üst çubukta görünür.
- Üstteki toplam, ham değerler toplandıktan **sonra** bir kez yuvarlanır. Tablodaki satırlar ise tek tek
  yuvarlanmış gösterilir. Bu yüzden satırları elle topladığınızda sonuç bir kuruş farklı çıkabilir. Bu bir hata
  değil, yuvarlamanın sırasıdır.

## 4. Sabit tarihli önizleme (isteğe bağlı)

Panoyu belli bir günün sabahındaki haliyle dondurup paylaşmak için:

```bash
npm run onizleme -- 2026-12-12
cd onizleme/site
npx vercel deploy
```

`onizleme/site` yalnız uygulama kodunu ve o günün verisini içerir. `gizli/` ve `pano.config.json` kopyalanmaz. Bu
sürüm kendini yenilemez ve üstünde sabit olduğunu yazar. **Dikkat:** önizlemedeki veriler gerçek verilerinizdir;
`***` gizlemesi yalnız ekranda gizler, sayfanın kaynağında rakamlar durur. Adresi kime verdiğinize dikkat edin.

## Komutlar

| Komut                       | Ne yapar                                            |
| --------------------------- | --------------------------------------------------- |
| `npm run dev`               | panoyu `http://localhost:8790` adresinde açar       |
| `npm run kurulum`           | ayar sihirbazı, `pano.config.json` yazar            |
| `npm run admob-yetki`       | AdMob için bir kerelik izin                         |
| `npm run topla`             | bütün kaynaklardan veriyi çeker                     |
| `npm run asc-talep -- <ID>` | App Store analitik raporlarını bir kez açar (Admin) |
| `npm run onizleme -- <gün>` | sabit tarihli, dağıtılabilir kopya hazırlar         |
| `npm run ornek`             | `ornek/ozet.json` örnek verisini yeniden üretir     |

## Klasörler

```
scripts/topla/   her kaynak için bir toplayıcı, veri/ozet.json yazar
src/features/pano/   panonun ekranı ve hesapları (lib/hesap.ts)
ornek/ozet.json  repoyla gelen uydurma veri
veri/            sizin veriniz (git'e girmez)
gizli/           anahtarlarınız (git'e girmez)
```

Kod yapısı için [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).
