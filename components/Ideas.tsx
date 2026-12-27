"use client";
/** One-tap lines. Whatever is picked lands in the text boxes, where it can still be edited. */
export function IdeaList({ name, lines, chosen, pick }: { name: string; lines: string[][]; chosen: string; pick: (line: string[]) => void }) {
  return <details className="ideas"><summary>{name}</summary><ul>{lines.map((l) => <li key={l.join()}><button aria-pressed={l.join("|") === chosen} onClick={() => pick(l)}>{l[0]}{l[1] && <b>{l[1]}</b>}</button></li>)}</ul></details>;
}
