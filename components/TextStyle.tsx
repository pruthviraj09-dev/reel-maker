"use client";
import { FONT_NAMES, PLAIN, type Lettering } from "@/lib/lettering";

type Range = [key: "size" | "letter" | "line" | "height" | "shadow", name: string, min: number, max: number, show: (v: number) => string];
const RANGES: Range[] = [
  ["size", "Size", .5, 1.6, (v) => `${v.toFixed(2)}x`], ["letter", "Letter spacing", -.06, .4, (v) => `${Math.round(v * 100)}`], ["line", "Line spacing", .8, 2, (v) => v.toFixed(2)],
  ["height", "Up or down", -.3, .3, (v) => `${v > 0 ? "+" : ""}${Math.round(v * 100)}`], ["shadow", "Shadow", 0, 1, (v) => `${Math.round(v * 100)}`],
];

export function TextStyle({ value: v, back, change }: { value: Lettering; back: string | null; change: (x: Partial<Lettering>) => void }) {
  const pick = <K extends "weight" | "slant" | "caps" | "align">(k: K, name: string, list: [Lettering[K], string][]) => <label>{name}<select value={v[k]} onChange={(e) => change({ [k]: e.target.value } as Partial<Lettering>)}>{list.map(([id, n]) => <option key={id} value={id}>{n}</option>)}</select></label>;
  return (
    <div className="group">
      <div className="duo">
        <label>Font<select value={v.font} onChange={(e) => change({ font: e.target.value as Lettering["font"] })}>{FONT_NAMES.map(([id, n]) => <option key={id} value={id}>{n}</option>)}</select></label>
        {pick("weight", "Weight", [["auto", "Automatic"], ["regular", "Regular"], ["bold", "Bold"]])}
        {pick("slant", "Slant", [["auto", "Automatic"], ["upright", "Upright"], ["italic", "Italic"]])}
        {pick("caps", "Capitals", [["auto", "Automatic"], ["typed", "As typed"], ["upper", "ALL CAPS"], ["lower", "lower case"]])}
        {pick("align", "Line up", [["left", "Left"], ["center", "Centre"], ["right", "Right"]])}
        <label>Text colour<input type="color" value={v.color} onChange={(e) => change({ color: e.target.value })} /></label>
        {back !== null && <label>Background<input type="color" value={v.back || back} onChange={(e) => change({ back: e.target.value })} /></label>}
        {v.mark && <label>Highlight<input type="color" value={v.markColor} onChange={(e) => change({ markColor: e.target.value })} /></label>}
      </div>
      <label className="check"><input type="checkbox" checked={v.mark} onChange={(e) => change({ mark: e.target.checked })} />Highlight behind the words</label>
      {RANGES.map(([k, name, min, max, show]) => <label key={k} className="slide"><span>{name}<b>{show(v[k])}</b></span><input type="range" min={min} max={max} step={.01} value={v[k]} onChange={(e) => change({ [k]: +e.target.value })} /></label>)}
      <button className="reset" onClick={() => change(PLAIN)}>Back to automatic</button>
    </div>
  );
}
