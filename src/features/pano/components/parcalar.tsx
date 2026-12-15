import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

import { G, GizliAlan, maskele, maskeMetin, useAcik } from "./gizli";

export function Kart({
  baslik,
  aciklama,
  sag,
  children,
  className,
}: {
  baslik?: ReactNode;
  aciklama?: ReactNode;
  sag?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <GizliAlan>
      {(goz, acik) => (
        <section
          className={cn(
            "border-cizgi bg-yuzey rounded-2xl border p-5",
            className,
          )}
        >
          {(baslik || sag) && (
            <header className="mb-4 flex items-start justify-between gap-4">
              <div className="min-w-0">
                {baslik && (
                  <h2 className="text-metin flex items-center gap-2 text-[15px] font-semibold tracking-tight">
                    {baslik}
                    {goz}
                  </h2>
                )}
                {aciklama && (
                  <p className="text-metin-3 mt-0.5 text-xs">{aciklama}</p>
                )}
              </div>
              {sag}
            </header>
          )}
          {acik ? children : maskele(children)}
        </section>
      )}
    </GizliAlan>
  );
}

// period total shown in a chart card's header, so the chart reads without hovering
export function DonemToplami({ deger, alt }: { deger: string; alt: string }) {
  return (
    <div className="shrink-0 text-right">
      <p className="text-metin text-xl leading-tight font-semibold tracking-tight">
        <G>{deger}</G>
      </p>
      <p className="text-metin-3 text-xs">{alt}</p>
    </div>
  );
}

const ROZET = "rounded-full px-1.5 py-0.5 text-[11px] font-medium";

export function Degisim({
  deger,
  ters = false,
}: {
  deger: number | "yeni" | null;
  ters?: boolean;
}) {
  const acik = useAcik();
  if (!acik && deger != null)
    return (
      <span className={cn(ROZET, "text-metin-3 bg-white/[0.06]")}>***</span>
    );
  if (deger === "yeni")
    return <span className={cn(ROZET, "bg-iyi/15 text-iyi")}>▲ yeni</span>;
  if (deger == null)
    return <span className="text-metin-3 text-xs">önceki dönem yok</span>;
  if (Math.abs(deger) < 0.005)
    return (
      <span className={cn(ROZET, "text-metin-2 bg-white/[0.06]")}>
        değişmedi
      </span>
    );
  const iyi = ters ? deger < 0 : deger > 0;
  const metin =
    deger >= 10
      ? `${Math.round(deger + 1)} kat`
      : `%${Math.round(Math.abs(deger) * 100)}`;
  return (
    <span
      className={cn(ROZET, iyi ? "bg-iyi/15 text-iyi" : "bg-kotu/15 text-kotu")}
    >
      {deger > 0 ? "▲" : "▼"} {metin}
    </span>
  );
}

// small daily trend under a KPI; area + line, scaled to its own max
export function Kivrim({ seri, renk }: { seri: number[]; renk: string }) {
  if (seri.length < 2) return null;
  const enCok = Math.max(...seri);
  const n = seri.length - 1;
  const cizgi = seri
    .map((v, i) => `${(i / n) * 100},${enCok ? 30 - (v / enCok) * 27 : 30}`)
    .join(" ");
  return (
    <svg
      viewBox="0 0 100 32"
      preserveAspectRatio="none"
      aria-hidden
      className="mt-3 block h-8 w-full"
    >
      <polygon points={`0,32 ${cizgi} 100,32`} fill={renk} fillOpacity={0.14} />
      <polyline
        points={cizgi}
        fill="none"
        stroke={renk}
        strokeWidth={1.5}
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

export function Kutu({
  ad,
  deger,
  alt,
  degisim,
  seri,
  renk = "var(--seri-1)",
}: {
  ad: string;
  deger: ReactNode;
  alt?: ReactNode;
  degisim?: number | "yeni" | null;
  seri?: number[];
  renk?: string;
}) {
  return (
    <GizliAlan>
      {(goz, acik) => (
        <div className="border-cizgi bg-yuzey flex flex-col rounded-2xl border px-4 pt-4 pb-3">
          <p className="text-metin-2 flex items-center justify-between gap-2 text-[13px]">
            {ad}
            {goz}
          </p>
          <p className="text-metin mt-2 text-[28px] leading-none font-semibold tracking-tight">
            {acik ? deger : maskele(deger)}
          </p>
          <div className="mt-2.5 flex min-h-5 flex-wrap items-center gap-x-2 gap-y-1">
            {degisim !== undefined && <Degisim deger={degisim} />}
            {alt && (
              <span className="text-metin-3 text-xs">
                {acik ? alt : maskele(alt)}
              </span>
            )}
          </div>
          {seri && (
            <div className="mt-auto">
              <Kivrim seri={seri} renk={renk} />
            </div>
          )}
        </div>
      )}
    </GizliAlan>
  );
}

export function Secici<T extends string | number>({
  secenekler,
  deger,
  degistir,
  etiket,
}: {
  secenekler: { deger: T; ad: ReactNode }[];
  deger: T;
  degistir: (d: T) => void;
  etiket: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={etiket}
      className="border-cizgi bg-yuzey flex max-w-full overflow-x-auto rounded-xl border p-1"
    >
      {secenekler.map((s) => (
        <button
          key={String(s.deger)}
          type="button"
          role="radio"
          aria-checked={s.deger === deger}
          onClick={() => degistir(s.deger)}
          className={cn(
            "flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] whitespace-nowrap transition-colors",
            s.deger === deger
              ? "text-metin bg-white/[0.1] font-medium"
              : "text-metin-2 hover:text-metin",
          )}
        >
          {s.ad}
        </button>
      ))}
    </div>
  );
}

export function Nokta({ renk }: { renk: string }) {
  return (
    <span
      aria-hidden
      className="inline-block size-2 shrink-0 rounded-full"
      style={{ background: renk }}
    />
  );
}

export function Bos({ children }: { children: ReactNode }) {
  return (
    <p className="text-metin-3 py-6 text-center text-[13px]">{children}</p>
  );
}

// Horizontal bar list for top-N breakdowns (single series, so no legend needed).
export function CubukListe({
  satirlar,
  renk = "var(--seri-1)",
  bicim = (n: number) => String(n),
}: {
  satirlar: { ad: ReactNode; adet: number; ek?: ReactNode }[];
  renk?: string;
  bicim?: (n: number) => string;
}) {
  const acik = useAcik();
  const enCok = Math.max(1, ...satirlar.map((s) => s.adet));
  if (!satirlar.length) return <Bos>Henüz veri yok</Bos>;
  return (
    <ul className="space-y-2.5">
      {satirlar.map((s, i) => (
        <li
          key={i}
          className="grid grid-cols-[minmax(0,9.5rem)_1fr_auto] items-center gap-3 text-[13px]"
        >
          <span className="text-metin-2 truncate">{s.ad}</span>
          <span className="h-2 rounded-full bg-white/[0.05]">
            <span
              className="block h-2 rounded-full"
              style={{
                width: `${Math.max(2, (s.adet / enCok) * 100)}%`,
                background: renk,
              }}
            />
          </span>
          <span className="text-metin text-right font-medium">
            {acik ? bicim(s.adet) : maskeMetin(bicim(s.adet))}
            {s.ek && (
              <span className="text-metin-3 ml-1.5 font-normal">
                {acik ? s.ek : maskele(s.ek)}
              </span>
            )}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function Tablo({ children }: { children: ReactNode }) {
  return (
    <div className="-mx-5 overflow-x-auto px-5">
      <table className="[&_th]:text-metin-3 [&_tr]:border-cizgi w-full text-left text-[13px] [&_tbody_tr]:transition-colors [&_tbody_tr:hover]:bg-white/[0.025] [&_tbody_tr:last-child]:border-0 [&_td]:py-2.5 [&_td]:pr-4 [&_td:last-child]:pr-0 [&_th]:pr-4 [&_th]:pb-2.5 [&_th]:text-[11px] [&_th]:font-medium [&_th]:tracking-wider [&_th]:uppercase [&_th:last-child]:pr-0 [&_tr]:border-b">
        {children}
      </table>
    </div>
  );
}
