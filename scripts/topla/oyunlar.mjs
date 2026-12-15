// The games on the dashboard come from pano.config.json (see pano.config.example.json).
// Order = categorical color slot order: color follows the game.
import { ayarlar } from "./ortak.mjs";

export const AYAR = ayarlar();
export const OYUNLAR = AYAR.oyunlar ?? [];
