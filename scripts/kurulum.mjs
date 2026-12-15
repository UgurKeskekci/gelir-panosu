// Setup wizard: asks for your games and accounts in Turkish and writes pano.config.json.
// Every question can be left empty; a source without settings is simply skipped by the collector.
//   npm run kurulum
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { createInterface } from "node:readline";
import { stdin, stdout } from "node:process";
import { fileURLToPath } from "node:url";

const KOK = join(dirname(fileURLToPath(import.meta.url)), "..");
const AYAR = join(KOK, "pano.config.json");
const GIZLI = process.env.GELIR_PANOSU_GIZLI ?? join(KOK, "gizli");

// own line queue instead of rl.question: works the same typed by hand or piped in
const rl = createInterface({ input: stdin });
const satirlar = [];
const bekleyenler = [];
let bitti = false;
rl.on("line", (s) => {
  const b = bekleyenler.shift();
  if (b) b(s);
  else satirlar.push(s);
});
rl.on("close", () => {
  bitti = true;
  for (const b of bekleyenler.splice(0)) b("");
});
const satir = () =>
  satirlar.length
    ? Promise.resolve(satirlar.shift())
    : bitti
      ? Promise.resolve("")
      : new Promise((coz) => bekleyenler.push(coz));
const sor = async (soru, varsayilan = "") => {
  stdout.write(`${soru}${varsayilan ? ` [${varsayilan}]` : ""}: `);
  const cevap = (await satir()).trim();
  if (!stdin.isTTY) stdout.write(`${cevap}\n`);
  return cevap || varsayilan;
};
const evet = async (soru) => /^e/i.test(await sor(`${soru} (e/h)`, "h"));
const kisaAd = (ad) =>
  ad
    .toLocaleLowerCase("tr")
    .replace(/ı/g, "i")
    .replace(/ğ/g, "g")
    .replace(/ü/g, "u")
    .replace(/ş/g, "s")
    .replace(/ö/g, "o")
    .replace(/ç/g, "c")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

console.log(`
Gelir Panosu kurulumu
---------------------
Boş bıraktığınız her soru atlanır. Atlanan kaynak panoda "ayarlanmadı" görünür.
Anahtar dosyaları buraya değil, ${GIZLI} klasörüne konur. Bu klasör git'e girmez.
`);

if (
  existsSync(AYAR) &&
  !(await evet("pano.config.json zaten var. Üzerine yazılsın mı?"))
) {
  console.log("Değişiklik yapılmadı.");
  rl.close();
  process.exit(0);
}

const ayar = {
  saatDilimi: await sor("Saat dilimi", "Europe/Istanbul"),
  oyunlar: [],
};

console.log("\n1) AdMob (reklam geliri)");
const yayinci = await sor(
  "  Yayıncı kimliği, AdMob > Ayarlar > Hesap bilgileri (pub-...)",
);
if (yayinci)
  ayar.admob = { yayinciKimligi: yayinci.replace(/^accounts\//, "") };

console.log("\n2) App Store Connect (indirme, satış, silme)");
const ascAnahtar = await sor(
  "  API anahtar kimliği, Kullanıcılar ve Erişim > Entegrasyonlar (Sales and Reports rolü)",
);
if (ascAnahtar) {
  ayar.appStoreConnect = {
    anahtarKimligi: ascAnahtar,
    issuerId: await sor("  Issuer ID"),
    vendorNumarasi: await sor("  Vendor numarası, Ödemeler ve Mali Raporlar"),
  };
}

console.log("\n3) PostHog (oyun içi davranış, isteğe bağlı)");
const phSunucu = await sor(
  "  PostHog adresi (AB için https://eu.posthog.com, ABD için https://us.posthog.com)",
);
if (phSunucu) ayar.posthog = { sunucu: phSunucu.replace(/\/$/, "") };

console.log("\n4) Oyunlar");
do {
  const ad = await sor("  Oyunun adı");
  if (!ad) break;
  const oyun = { id: kisaAd(ad), ad };
  const apple = await sor("    App Store kimliği (Apple ID, yalnız rakam)");
  if (apple) oyun.appleId = apple;
  const admobApp = await sor("    AdMob uygulama kimliği (ca-app-pub-...~...)");
  if (admobApp) oyun.admobApp = admobApp;
  const rc = await sor("    RevenueCat proje kimliği (isteğe bağlı)");
  if (rc) oyun.revenuecat = { proje: rc, anahtarDosyasi: `rc-${oyun.id}.key` };
  if (ayar.posthog) {
    const ph = await sor("    PostHog proje numarası (isteğe bağlı)");
    if (ph) oyun.posthogProje = Number(ph);
  }
  ayar.oyunlar.push(oyun);
} while (await evet("  Başka oyun eklensin mi?"));

writeFileSync(AYAR, `${JSON.stringify(ayar, null, 2)}\n`);
mkdirSync(GIZLI, { recursive: true });

const gerekli = [];
if (ayar.admob)
  gerekli.push(
    "admob-istemci.json   Google Cloud'da Masaüstü OAuth istemcisi (indirilen JSON)",
    "admob-token.json     `npm run admob-yetki` sizin için oluşturur",
  );
if (ayar.appStoreConnect)
  gerekli.push(
    `AuthKey_${ayar.appStoreConnect.anahtarKimligi}.p8   App Store Connect'ten indirilen anahtar`,
  );
for (const o of ayar.oyunlar)
  if (o.revenuecat)
    gerekli.push(
      `${o.revenuecat.anahtarDosyasi}   RevenueCat v2 salt okunur anahtar`,
    );
if (ayar.oyunlar.some((o) => o.posthogProje))
  gerekli.push("posthog.key   PostHog kişisel API anahtarı (query:read)");

console.log(`\nyazıldı ${AYAR}`);
if (gerekli.length) {
  console.log(`\nŞu dosyaları ${GIZLI} içine koyun:`);
  for (const g of gerekli) console.log(`  - ${g}`);
}
console.log(`
Sonra:
  npm run topla   verileri çeker (veri/ozet.json)
  npm run dev     http://localhost:8790
`);
rl.close();
