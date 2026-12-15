"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";

import { yenileIstegi } from "../services/yenile-istegi";

const ESKI_SAAT = 3;

export function YenileDugmesi({ olusturma }: { olusturma: string }) {
  const router = useRouter();
  const [calisiyor, setCalisiyor] = useState(false);
  const [hata, setHata] = useState<string | null>(null);
  const [, gecis] = useTransition();

  async function yenile() {
    setCalisiyor(true);
    setHata(null);
    try {
      const s = await yenileIstegi();
      if (!s.tamam) setHata("Bazı kaynaklar alınamadı, ayrıntı aşağıda");
      gecis(() => router.refresh());
    } catch {
      setHata("Yenilenemedi");
    } finally {
      setCalisiyor(false);
    }
  }

  // stale data refreshes itself once when the page opens
  useEffect(() => {
    if (Date.now() - new Date(olusturma).getTime() <= ESKI_SAAT * 3600_000)
      return;
    const t = setTimeout(() => void yenile(), 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="flex items-center gap-3">
      {hata && <span className="text-uyari text-xs">{hata}</span>}
      <button
        type="button"
        onClick={yenile}
        disabled={calisiyor}
        className="border-cizgi-guclu bg-yuzey-2 text-metin rounded-xl border px-3.5 py-2 text-[13px] font-medium transition-colors hover:bg-white/10 disabled:opacity-60"
      >
        {calisiyor ? "Yenileniyor…" : "Yenile"}
      </button>
    </div>
  );
}
