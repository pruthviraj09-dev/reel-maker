import { MOST_POSES } from "./types.ts";
import { develop } from "./puppet.ts";

const picture = (f: File) => /^image\//.test(f.type) || /\.(png|jpe?g|webp|avif|gif)$/i.test(f.name);
/** Pictures somebody dropped, looking inside any folders. */
export async function dropped(list: DataTransferItemList): Promise<File[]> {
  const out: File[] = [], walk = async (e: FileSystemEntry): Promise<void> => {
    if (e.isFile) { out.push(await new Promise<File>((yes, no) => (e as FileSystemFileEntry).file(yes, no))); return; }
    const r = (e as FileSystemDirectoryEntry).createReader(); for (;;) { const some = await new Promise<FileSystemEntry[]>((yes, no) => r.readEntries(yes, no)); if (!some.length) break; for (const x of some) await walk(x); }
  };
  for (const e of [...list].map((i) => i.webkitGetAsEntry()).filter((x) => !!x)) await walk(e!); return out;
}
export const pictures = (files: File[]) => files.filter(picture).slice(0, MOST_POSES);

/** Cuts each picture out and sends it. Returns the names of any that couldn't be read. */
export async function sendCast<T>(id: string, files: File[], progress: (done: number) => void, each?: (f: T) => void) {
  const bad: string[] = []; let kept = 0;
  for (const [i, file] of files.entries()) {
    let made; try { made = await develop(file); } catch { bad.push(file.name); progress(i + 1); continue; }
    const { pose, blob } = made, q = new URLSearchParams({ name: file.name.replace(/\.[^.]+$/, ""), w: `${pose.w}`, h: `${pose.h}`, frame: pose.frame, back: pose.back.replace(/[^\d,]/g, ""), wear: pose.wear.join() }), r = await fetch(`/api/films/${id}/cast?${q}`, { method: "POST", headers: { "content-type": "image/png" }, body: blob }), d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.error ?? "The pictures couldn't be saved. Try again."); kept++; each?.(d); progress(i + 1);
  }
  return { bad, kept };
}
export const unreadable = (bad: string[]) => (bad.length ? `${bad.length === 1 ? "This file" : "These files"} couldn't be read: ${bad.slice(0, 3).join(", ")}${bad.length > 3 ? ` and ${bad.length - 3} more` : ""}. Save them as PNG or JPG.` : "");
