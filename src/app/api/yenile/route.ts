import { yenile } from "@/features/pano";

export async function POST() {
  const sonuc = await yenile();
  return Response.json(
    { tamam: sonuc.tamam, cikti: sonuc.cikti },
    { status: 200 },
  );
}
