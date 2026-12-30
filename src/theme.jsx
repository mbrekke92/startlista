// Felles utseende for hele startlista: mørk bakgrunn, frostede kort, tynn lys kant,
// hvit tekst og én aksentfarge. Bytt ACCENT for å endre aksentfargen overalt.
export const FONT = "'DM Sans', sans-serif";
export const ACCENT = "#8FE3B0";
export const ACCENT_SOFT = "rgba(143,227,176,0.16)";
export const INK = "#1B1B1F";            // tekst på hvite knapper
export const T1 = "#FFFFFF";
export const T2 = "rgba(255,255,255,0.76)";
export const T3 = "rgba(255,255,255,0.62)";
export const LINE = "rgba(255,255,255,0.10)";
export const EDGE = "rgba(255,255,255,0.17)";
export const DANGER = "#FFA3A3";

// Kortene demper den varme bakgrunnen, så innholdet skiller seg fra den
const frost = { backdropFilter: "blur(22px) saturate(80%)", WebkitBackdropFilter: "blur(22px) saturate(80%)" };
export const glass = { ...frost, background: "linear-gradient(165deg, rgba(46,46,50,0.46) 0%, rgba(30,30,33,0.52) 45%, rgba(23,23,26,0.58) 100%)", border: "1px solid rgba(255,255,255,0.13)", boxShadow: "inset 0 1px 0 rgba(255,255,255,0.09), 0 12px 30px rgba(8,7,9,0.25)" };
export const solidGlass = { backdropFilter: "blur(30px)", WebkitBackdropFilter: "blur(30px)", background: "rgba(44,42,45,0.95)", border: "1px solid " + EDGE, boxShadow: "0 20px 60px rgba(6,5,7,0.55)" };
export const inner = { background: "rgba(255,255,255,0.06)", border: "1px solid " + LINE };
export const primary = { fontFamily: FONT, fontSize: 14, fontWeight: 600, padding: "11px 24px", borderRadius: 24, border: "1px solid #fff", background: "#fff", color: INK, cursor: "pointer" };
export const secondary = { ...primary, border: "1px solid " + EDGE, background: "rgba(255,255,255,0.07)", color: "#fff" };
export const input = { fontFamily: FONT, fontSize: 16, padding: "14px 16px", border: "1px solid " + EDGE, borderRadius: 14, background: "rgba(12,11,13,0.28)", color: "#fff", width: "100%", boxSizing: "border-box", outline: "none" };
export const eyebrow = { fontFamily: FONT, fontSize: 11, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.9px", color: T2, margin: 0 };
export const bigNumber = { fontFamily: FONT, fontWeight: 300, letterSpacing: "-0.045em", lineHeight: 1, fontVariantNumeric: "tabular-nums" };

// Tegnet pil for lenker ut av siden. Pil som skrifttegn blir en blå emoji på iPhone.
export const OutArrow = ({ size = 14, style }) => <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0, ...style }}><path d="M7 17L17 7M8.500 7H17v8.500" /></svg>;

// Bakgrunnen ligger fast bak alt innhold. Bare farger, ingen bilder.
const sky = (warm, blue, rose) => [
  "radial-gradient(" + warm + ", transparent 62%)",
  "radial-gradient(" + blue + ", transparent 62%)",
  "radial-gradient(" + rose + ", transparent 64%)",
  "linear-gradient(170deg, #3E3A3C 0%, #29282C 45%, #1B1B1F 100%)",
].join(", ");
// Brede skjermer får de samme fargene som mobilen, men målt etter høyden og svakere, ellers fyller de varme flatene hele skjermen.
const SKY = ".backdrop{background:" + sky("90vmax 60vmax at 12% -12%, rgba(214,150,110,0.42)", "70vmax 55vmax at 105% 22%, rgba(92,120,150,0.30)", "80vmax 60vmax at 30% 112%, rgba(120,80,92,0.38)") + "}"
  + "@media (min-width:760px) and (orientation:landscape){.backdrop{background:" + sky("130vh 60vh at 12% -12%, rgba(196,152,124,0.26)", "110vh 60vh at 100% 20%, rgba(92,120,150,0.24)", "130vh 55vh at 30% 114%, rgba(112,88,98,0.24)") + "}}";
export function Backdrop() {
  return <><style>{SKY}</style><div aria-hidden="true" className="backdrop" style={{ position: "fixed", inset: 0, zIndex: -1, pointerEvents: "none" }} /></>;
}

export function Screen({ children }) {
  return (
    <div style={{ minHeight: "100dvh", display: "flex", alignItems: "center", justifyContent: "center", padding: "32px 20px", boxSizing: "border-box", fontFamily: FONT, color: T1 }}>
      <Backdrop />
      <div style={{ ...glass, borderRadius: 24, padding: "32px 26px", width: "100%", maxWidth: 400, boxSizing: "border-box" }}>{children}</div>
    </div>
  );
}

// Knapp som er av eller på. Den valgte er hvit.
export const Chip = ({ on, onClick, children }) => <button aria-pressed={!!on} onClick={onClick} style={{ fontFamily: FONT, fontSize: 13, fontWeight: 600, padding: "8px 15px", borderRadius: 20, border: "1px solid " + (on ? "#fff" : EDGE), background: on ? "#fff" : "rgba(255,255,255,0.07)", color: on ? INK : T1, cursor: "pointer", whiteSpace: "nowrap", flexShrink: 0 }}>{children}</button>;

// Filter på løpstype. Kan dras sidelengs når det er flere enn det er plass til.
export const TypeChips = ({ types, value, onChange }) => (
  <div className="chips" role="group" aria-label="Vis løpstype" style={{ display: "flex", gap: 8, overflowX: "auto", scrollbarWidth: "none", WebkitOverflowScrolling: "touch", margin: "0 -20px 6px", padding: "4px 20px 8px" }}>
    <style>{".chips::-webkit-scrollbar{display:none}"}</style>
    {[["", "Alle"]].concat(types).map((t) => <Chip key={t[0]} on={value === t[0]} onClick={() => onChange(t[0])}>{t[1]}</Chip>)}
  </div>
);

export const RACE_TYPES = [["vei", "Gateløp"], ["bane", "Baneløp"], ["terreng", "Terrengløp"], ["ultra", "Ultraløp"], ["motbakke", "Motbakkeløp"], ["stafett", "Stafett"]];
