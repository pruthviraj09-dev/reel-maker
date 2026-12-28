"use client";
import { useEffect, useRef } from "react";
import { LONGEST_MESSAGE, MOST_MESSAGES, namesIn, REACTIONS, titleOf, type ChatEdit, type Msg } from "@/lib/chat";

/** The messages, one on each row. Picking one shows it in the preview. */
export function ChatPanel({ edit, change, pick, setPick, fits }: { edit: ChatEdit; change: (x: Partial<ChatEdit>) => void; pick: number | null; setPick: (i: number | null) => void; fits: number }) {
  const { msgs } = edit, names = namesIn(msgs), full = msgs.length >= MOST_MESSAGES, list = useRef<HTMLOListElement>(null), fresh = useRef(false), said = msgs.filter((m) => m.text.trim()).length;
  useEffect(() => { const li = pick !== null && list.current?.children[pick]; if (!li) return; const box = list.current!; if (li instanceof HTMLElement && (li.offsetTop < box.scrollTop || li.offsetTop + li.offsetHeight > box.scrollTop + box.clientHeight)) box.scrollTop = li.offsetTop - box.clientHeight / 3; if (fresh.current) { fresh.current = false; li.querySelector("input")?.focus(); } }, [pick, msgs.length]);
  const set = (i: number, x: Partial<Msg>) => change({ msgs: msgs.map((m, k) => (k === i ? { ...m, ...x } : m)) }), move = (i: number, by: number) => { const q = [...msgs]; [q[i], q[i + by]] = [q[i + by], q[i]]; change({ msgs: q }); setPick(i + by); };
  function add() { const at = pick !== null ? pick + 1 : msgs.length, before = msgs[at - 1], other = msgs.slice(0, at).findLast((m) => m.who === "them") ?? msgs.find((m) => m.who === "them"); fresh.current = true; change({ msgs: [...msgs.slice(0, at), before?.who === "them" ? { who: "me", text: "" } : { who: "them", name: other?.name, text: "" }, ...msgs.slice(at)] }); setPick(at); }
  /** Swaps who is on the right-hand side. */
  const become = (name: string) => { const old = titleOf(edit).slice(0, 30); change({ title: edit.title, msgs: msgs.map((m) => (m.who === "them" && m.name === name ? { ...m, who: "me", name: undefined } : m.who === "me" ? { ...m, who: "them", name: names.length > 1 ? "Me" : old === name ? "Them" : old } : m)) }); };
  return <div className="castbox">
    <ol className="msgs" ref={list}>{msgs.map((m, i) => <li key={i} className={pick === i ? "on" : undefined}>
      <select value={m.who === "them" ? `them:${m.name ?? ""}` : m.who} aria-label={`Who sends message ${i + 1}`} onChange={(e) => { const [who, ...name] = e.target.value.split(":"); set(i, { who: who as Msg["who"], name: who === "them" ? name.join(":") || undefined : undefined }); }}><option value="me">Me</option>{(names.length ? names : [""]).map((n) => <option key={n} value={`them:${n}`}>{n || "Them"}</option>)}{names.length > 0 && m.who === "them" && !m.name && <option value="them:">Them</option>}<option value="note">Note</option></select>
      <input value={m.text} maxLength={LONGEST_MESSAGE} placeholder={m.who === "note" ? "Tuesday, 2:14 AM" : "Message"} aria-label={`Message ${i + 1}`} onFocus={() => setPick(i)} onChange={(e) => set(i, { text: e.target.value })} onKeyDown={(e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing && !full) { e.preventDefault(); add(); } }} />
      <select className="react" value={m.react ?? ""} disabled={m.who === "note"} aria-label={`Reaction to message ${i + 1}`} onChange={(e) => { set(i, { react: e.target.value || undefined }); setPick(i); }}><option value="">No reaction</option>{REACTIONS.map((r) => <option key={r} value={r}>{r}</option>)}</select>
      <button className="reset" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move message ${i + 1} up`}>Up</button><button className="reset" disabled={i === msgs.length - 1} onClick={() => move(i, 1)} aria-label={`Move message ${i + 1} down`}>Down</button><button className="reset" onClick={() => { change({ msgs: msgs.filter((_, k) => k !== i) }); setPick(null); }} aria-label={`Delete message ${i + 1}`}>Delete</button>
    </li>)}</ol>
    <div className="fix"><button className="plain" disabled={full} onClick={add}>Add a message</button>{names.length > 0 && <label>Which one is you?<select value="" onChange={(e) => become(e.target.value)}><option value="">{msgs.some((m) => m.who === "me") ? "Me" : "Nobody yet"}</option>{names.map((n) => <option key={n} value={n}>{n}</option>)}</select></label>}</div>
    <p className="hint">{fits < said ? `A minute has room for the first ${fits} of your ${said} messages. Speed it up, or shorten the chat.` : "Three dots on their own show somebody typing, then stopping."}</p>
  </div>;
}
