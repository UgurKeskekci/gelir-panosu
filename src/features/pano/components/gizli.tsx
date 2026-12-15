"use client";

// Every number on the dashboard starts hidden as *** so a screen recording shows only what you choose.
// The eye in the toolbar opens all of them; the eye on a card or tile opens just that one.
// ?goster=hepsi in the URL starts with everything open (handy for automated browser tests).
import {
  cloneElement,
  createContext,
  isValidElement,
  useContext,
  useEffect,
  useState,
  type ReactElement,
  type ReactNode,
} from "react";

import { cn } from "@/lib/utils";

export const MASKE = "***";

const Genel = createContext<{
  hepsi: boolean;
  setHepsi: (v: boolean) => void;
  surum: number;
}>({ hepsi: true, setHepsi: () => {}, surum: 0 });

const Alan = createContext<boolean>(false);

export function GizlilikSaglayici({ children }: { children: ReactNode }) {
  const [hepsi, setHepsiHam] = useState(false);
  // bumping this closes every card's own eye when the global switch changes
  const [surum, setSurum] = useState(0);
  const setHepsi = (v: boolean) => {
    setHepsiHam(v);
    setSurum((s) => s + 1);
  };
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("goster") !== "hepsi")
      return;
    const t = setTimeout(() => setHepsiHam(true), 0);
    return () => clearTimeout(t);
  }, []);
  return (
    <Genel.Provider value={{ hepsi, setHepsi, surum }}>
      {children}
    </Genel.Provider>
  );
}

// true when numbers in this area may be shown
export function useAcik() {
  const { hepsi } = useContext(Genel);
  const alan = useContext(Alan);
  return hepsi || alan;
}

// wraps a single value: the value when open, *** otherwise
export function G({ children }: { children: ReactNode }) {
  const acik = useAcik();
  return acik ? (
    <>{children}</>
  ) : (
    <span aria-label="gizli değer" className="tracking-widest">
      {MASKE}
    </span>
  );
}

// "₺94,82" -> "₺***", "3 kişi" -> "*** kişi": only the digits go, labels stay readable
export function maskeMetin(metin: string) {
  return metin.replace(/[+\-−]?\d[\d.,]*/g, MASKE);
}

// walks the JSX a card was given and masks every number in it. Components that compute their own
// labels (charts, bar lists, tiles) read useAcik() instead, since their text is not in this tree.
export function maskele(dugum: ReactNode): ReactNode {
  if (typeof dugum === "string")
    return /\d/.test(dugum) ? maskeMetin(dugum) : dugum;
  if (typeof dugum === "number" || typeof dugum === "bigint") return MASKE;
  // cloned elements lose React's "static child" mark, so unkeyed ones get their position as key
  if (Array.isArray(dugum))
    return dugum.map((c, i) => {
      const m = maskele(c);
      return isValidElement(m) && m.key == null
        ? cloneElement(m, { key: `m${i}` })
        : m;
    });
  if (isValidElement(dugum)) {
    const el = dugum as ReactElement<{ children?: ReactNode }>;
    const ic = el.props.children;
    if (ic === undefined) return el;
    // passed as separate arguments, like JSX does, so static children need no keys
    return Array.isArray(ic)
      ? cloneElement(el, undefined, ...ic.map(maskele))
      : cloneElement(el, undefined, maskele(ic));
  }
  return dugum;
}

// a card or tile with its own eye; children get the eye button and whether numbers may show
export function GizliAlan({
  children,
}: {
  children: (goz: ReactNode, acik: boolean) => ReactNode;
}) {
  const { hepsi, surum } = useContext(Genel);
  const ust = useContext(Alan);
  const [acik, setAcik] = useState(false);
  const [sonSurum, setSonSurum] = useState(surum);
  if (sonSurum !== surum) {
    setSonSurum(surum);
    setAcik(false);
  }
  const gorunur = hepsi || ust || acik;
  const goz = (
    <GozDugmesi
      acik={gorunur}
      kilitli={hepsi || ust}
      degistir={() => setAcik((v) => !v)}
    />
  );
  return (
    <Alan.Provider value={ust || acik}>{children(goz, gorunur)}</Alan.Provider>
  );
}

export function GenelGoz() {
  const { hepsi, setHepsi } = useContext(Genel);
  return (
    <button
      type="button"
      onClick={() => setHepsi(!hepsi)}
      aria-pressed={hepsi}
      className="border-cizgi bg-yuzey text-metin-2 hover:text-metin flex items-center gap-1.5 rounded-xl border px-3 py-2 text-[13px] font-medium transition-colors"
    >
      <GozSimgesi acik={hepsi} />
      {hepsi ? "Tümünü gizle" : "Tümünü göster"}
    </button>
  );
}

function GozDugmesi({
  acik,
  kilitli,
  degistir,
}: {
  acik: boolean;
  kilitli: boolean;
  degistir: () => void;
}) {
  return (
    <button
      type="button"
      onClick={degistir}
      disabled={kilitli}
      aria-pressed={acik}
      aria-label={acik ? "Değerleri gizle" : "Değerleri göster"}
      title={acik ? "Gizle" : "Göster"}
      className={cn(
        "text-metin-3 hover:text-metin -m-1 shrink-0 rounded-md p-1 transition-colors disabled:opacity-40",
        acik && "text-metin-2",
      )}
    >
      <GozSimgesi acik={acik} />
    </button>
  );
}

function GozSimgesi({ acik }: { acik: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden
      className="size-4"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
      <circle cx="12" cy="12" r="3" />
      {!acik && <path d="M3 3l18 18" />}
    </svg>
  );
}
