import { connection } from "next/server";
import { Suspense } from "react";

import { Pano, getOzet } from "@/features/pano";

async function PanoVerisi() {
  await connection();
  const ozet = await getOzet();
  if (!ozet)
    return (
      <div className="text-metin-2 mx-auto max-w-xl px-6 py-24 text-sm">
        Henüz veri yok. Önce <code className="text-metin">npm run topla</code>{" "}
        çalıştırın.
      </div>
    );
  return <Pano ozet={ozet} />;
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="text-metin-3 px-6 py-24 text-center text-xs">
          Yükleniyor…
        </div>
      }
    >
      <PanoVerisi />
    </Suspense>
  );
}
