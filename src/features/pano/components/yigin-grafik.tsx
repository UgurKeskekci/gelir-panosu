"use client";

import { useEffect, useRef, useState } from "react";

import { kisaTarih } from "../lib/hesap";
import { maskeMetin, useAcik } from "./gizli";
import { Nokta } from "./parcalar";

export type Seri = { id: string; ad: string; renk: string };

const SOL = 52;
const ALT = 22;
const UST = 8;

// smallest 1-2-5 step that covers the max in at most 4 intervals; counts never get fractional ticks
function eksen(enCok: number, tamSayi: boolean) {
  if (enCok <= 0) return { ust: tamSayi ? 4 : 1, adim: tamSayi ? 1 : 0.25 };
  let us = 10 ** Math.floor(Math.log10(enCok / 4));
  for (;;) {
    for (const k of [1, 2, 2.5, 5]) {
      const adim = k * us;
      if (tamSayi && adim < 1) continue;
      if (tamSayi && k === 2.5 && us < 10) continue;
      if (Math.ceil(enCok / adim) <= 4)
        return { ust: Math.ceil(enCok / adim) * adim, adim };
    }
    us *= 10;
  }
}

// rectangle with only the top corners rounded; the bottom stays flat on the baseline
function ustYuvarlak(x: number, y: number, w: number, h: number, r: number) {
  const k = Math.min(r, w / 2, h);
  return `M${x},${y + h}V${y + k}Q${x},${y} ${x + k},${y}H${x + w - k}Q${x + w},${y} ${x + w},${y + k}V${y + h}Z`;
}

export function YiginGrafik({
  gunler,
  seriler,
  deger,
  bicim,
  yukseklik = 220,
  tamSayi = false,
}: {
  gunler: string[];
  seriler: Seri[];
  deger: (gun: string, seri: string) => number;
  bicim: (n: number) => string;
  yukseklik?: number;
  tamSayi?: boolean;
}) {
  const acik = useAcik();
  const yaz = (n: number) => (acik ? bicim(n) : maskeMetin(bicim(n)));
  const kap = useRef<HTMLDivElement>(null);
  const [gen, setGen] = useState(0);
  const [secili, setSecili] = useState<number | null>(null);

  useEffect(() => {
    const el = kap.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) =>
      setGen(Math.floor(e.contentRect.width)),
    );
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const toplamlar = gunler.map((g) =>
    seriler.reduce((s, sr) => s + deger(g, sr.id), 0),
  );
  const { ust, adim } = eksen(Math.max(0, ...toplamlar), tamSayi);
  const icG = Math.max(0, gen - SOL);
  const icY = yukseklik - ALT - UST;
  const bant = gunler.length ? icG / gunler.length : 0;
  const cubukG = Math.max(2, Math.min(26, bant * 0.68));
  const y = (v: number) => UST + icY - (v / ust) * icY;
  const tikler = Array.from(
    { length: Math.round(ust / adim) + 1 },
    (_, i) => i * adim,
  );
  const etiketAdim = Math.max(
    1,
    Math.ceil(gunler.length / Math.max(1, Math.floor(icG / 70))),
  );

  const sec = secili != null ? gunler[secili] : null;
  const ipX = secili != null ? SOL + bant * (secili + 0.5) : 0;

  return (
    <div>
      {seriler.length > 1 && (
        <ul className="text-metin-2 mb-3 flex flex-wrap gap-x-4 gap-y-1 text-[13px]">
          {seriler.map((s) => (
            <li key={s.id} className="flex items-center gap-1.5">
              <Nokta renk={s.renk} />
              {s.ad}
            </li>
          ))}
        </ul>
      )}
      <div
        ref={kap}
        className="relative"
        style={{ height: yukseklik }}
        onMouseLeave={() => setSecili(null)}
      >
        {gen > 0 && (
          <svg
            width={gen}
            height={yukseklik}
            role="img"
            aria-label="Günlük grafik"
            className="block"
          >
            {tikler.map((t) => (
              <g key={t}>
                <line
                  x1={SOL}
                  x2={gen}
                  y1={y(t)}
                  y2={y(t)}
                  stroke="rgb(255 255 255 / 0.06)"
                />
                <text
                  x={SOL - 8}
                  y={y(t)}
                  dy="0.32em"
                  textAnchor="end"
                  className="fill-metin-3 text-[11px]"
                >
                  {yaz(t)}
                </text>
              </g>
            ))}
            {secili != null && (
              <rect
                x={SOL + bant * secili}
                y={UST}
                width={bant}
                height={icY}
                fill="rgb(255 255 255 / 0.04)"
              />
            )}
            {gunler.map((g, i) => {
              const x = SOL + bant * i + (bant - cubukG) / 2;
              let taban = 0;
              const dolu = seriler.filter((s) => deger(g, s.id) > 0);
              return (
                <g key={g}>
                  {dolu.map((s, j) => {
                    const v = deger(g, s.id);
                    const y0 = y(taban);
                    const y1 = y(taban + v);
                    taban += v;
                    const enUst = j === dolu.length - 1;
                    // 2px surface gap between stacked segments
                    const h = Math.max(1, y0 - y1 - (enUst ? 0 : 2));
                    return enUst ? (
                      <path
                        key={s.id}
                        d={ustYuvarlak(x, y0 - h, cubukG, h, 4)}
                        fill={s.renk}
                      />
                    ) : (
                      <rect
                        key={s.id}
                        x={x}
                        y={y0 - h}
                        width={cubukG}
                        height={h}
                        fill={s.renk}
                      />
                    );
                  })}
                  {i % etiketAdim === 0 && (
                    <text
                      x={SOL + bant * (i + 0.5)}
                      y={yukseklik - 6}
                      textAnchor="middle"
                      className="fill-metin-3 text-[11px]"
                    >
                      {kisaTarih(g)}
                    </text>
                  )}
                  <rect
                    x={SOL + bant * i}
                    y={0}
                    width={bant}
                    height={yukseklik}
                    fill="transparent"
                    onMouseEnter={() => setSecili(i)}
                  />
                </g>
              );
            })}
            <line
              x1={SOL}
              x2={gen}
              y1={y(0)}
              y2={y(0)}
              stroke="rgb(255 255 255 / 0.14)"
            />
          </svg>
        )}
        {sec && (
          <div
            className="border-cizgi-guclu pointer-events-none absolute top-0 z-10 min-w-44 rounded-xl border bg-[#202328] px-3 py-2.5 text-[13px] whitespace-nowrap shadow-xl"
            style={{
              left: ipX,
              transform: `translateX(${ipX > gen * 0.6 ? "calc(-100% - 12px)" : "12px"})`,
            }}
          >
            <p className="text-metin-2 mb-1.5">{kisaTarih(sec)}</p>
            {seriler.map((s) => (
              <p
                key={s.id}
                className="flex items-center justify-between gap-4 py-0.5"
              >
                <span className="text-metin-2 flex items-center gap-1.5">
                  <Nokta renk={s.renk} />
                  {s.ad}
                </span>
                <span className="text-metin">{yaz(deger(sec, s.id))}</span>
              </p>
            ))}
            {seriler.length > 1 && (
              <p className="border-cizgi mt-1 flex justify-between border-t pt-1.5">
                <span className="text-metin-2">Toplam</span>
                <span className="text-metin font-medium">
                  {yaz(toplamlar[secili ?? 0])}
                </span>
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
