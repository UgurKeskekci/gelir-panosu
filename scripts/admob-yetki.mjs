// One-time AdMob sign-in: opens Google's consent page, catches the answer on localhost and writes
// gizli/admob-token.json (refresh token, read-only AdMob scope). Needs gizli/admob-istemci.json,
// a "Desktop app" OAuth client from Google Cloud Console with the AdMob API enabled.
//   npm run admob-yetki
import { readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { join } from "node:path";

import { GIZLI } from "./topla/ortak.mjs";

const PORT = 8791;
const DONUS = `http://127.0.0.1:${PORT}`;
const { installed: istemci } = JSON.parse(
  readFileSync(join(GIZLI, "admob-istemci.json"), "utf8"),
);

const adres = new URL("https://accounts.google.com/o/oauth2/v2/auth");
adres.search = new URLSearchParams({
  client_id: istemci.client_id,
  redirect_uri: DONUS,
  response_type: "code",
  scope: "https://www.googleapis.com/auth/admob.readonly",
  access_type: "offline",
  prompt: "consent",
}).toString();

console.log(
  `Tarayıcıda şu adresi açıp AdMob hesabınızla izin verin:\n\n${adres}\n`,
);

const sunucu = createServer(async (istek, cevap) => {
  const kod = new URL(istek.url, DONUS).searchParams.get("code");
  if (!kod) {
    cevap.end("Kod gelmedi, adresi yeniden açın.");
    return;
  }
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code: kod,
      client_id: istemci.client_id,
      client_secret: istemci.client_secret,
      redirect_uri: DONUS,
      grant_type: "authorization_code",
    }),
  });
  const jeton = await r.json();
  if (!jeton.refresh_token) {
    cevap.end("Yenileme anahtarı alınamadı. Terminale bakın.");
    console.error(jeton);
  } else {
    writeFileSync(
      join(GIZLI, "admob-token.json"),
      JSON.stringify({ refresh_token: jeton.refresh_token }),
    );
    cevap.end("Tamam. Bu sekmeyi kapatabilirsiniz.");
    console.log(`yazıldı ${join(GIZLI, "admob-token.json")}`);
  }
  sunucu.close();
});
sunucu.listen(PORT, "127.0.0.1");
