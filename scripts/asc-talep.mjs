// One-time: opens ONGOING App Store Connect Analytics report requests (deletions, sessions, store views)
// for every game. Needs an ADMIN API key; the Sales key the collector uses can only read them afterwards.
//   1. App Store Connect > Users and Access > Integrations > Team Keys: create a key with the Admin role
//   2. put AuthKey_<KEYID>.p8 into the project's gizli/ folder
//   3. npm run asc-talep -- <KEYID>
import { existsSync } from "node:fs";
import { join } from "node:path";

import { AYAR, OYUNLAR } from "./topla/oyunlar.mjs";
import { GIZLI, ascJeton, jsonIstek } from "./topla/ortak.mjs";

const ISSUER = AYAR.appStoreConnect?.issuerId;
if (!ISSUER) {
  console.error("pano.config.json içinde appStoreConnect.issuerId yok");
  process.exit(1);
}
const keyId = process.argv[2];
if (!keyId) {
  console.error("kullanım: npm run asc-talep -- <ADMIN_KEY_ID>");
  process.exit(1);
}
const anahtar = join(GIZLI, `AuthKey_${keyId}.p8`);
if (!existsSync(anahtar)) {
  console.error(`anahtar dosyası yok: ${anahtar}`);
  process.exit(1);
}

const api = (yol, secenek = {}) =>
  jsonIstek(`https://api.appstoreconnect.apple.com${yol}`, {
    ...secenek,
    headers: {
      Authorization: `Bearer ${ascJeton(keyId, ISSUER, anahtar)}`,
      "Content-Type": "application/json",
    },
  });

for (const oyun of OYUNLAR.filter((o) => o.appleId)) {
  const var_ = (await api(`/v1/apps/${oyun.appleId}/analyticsReportRequests`))
    .data;
  if (
    var_.some(
      (t) =>
        t.attributes.accessType === "ONGOING" &&
        !t.attributes.stoppedDueToInactivity,
    )
  ) {
    console.log(`${oyun.ad}: talep zaten açık`);
    continue;
  }
  const yeni = await api("/v1/analyticsReportRequests", {
    method: "POST",
    body: JSON.stringify({
      data: {
        type: "analyticsReportRequests",
        attributes: { accessType: "ONGOING" },
        relationships: { app: { data: { type: "apps", id: oyun.appleId } } },
      },
    }),
  });
  console.log(`${oyun.ad}: talep açıldı ${yeni.data.id}`);
}
console.log(
  "Apple ilk raporları 1-2 gün içinde hazırlar; pano sonra kendiliğinden gösterir.",
);
