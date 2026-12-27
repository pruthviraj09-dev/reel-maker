import { addPose, get, no, own } from "@/lib/server/studio";
import type { Pose } from "@/lib/types";
const MOST = 20_000_000, FRAMES: Pose["frame"][] = ["close", "whole", "ride", "card"], PNG = [0x89, 0x50, 0x4e, 0x47];
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!own(req)) return no(403, "Not allowed");
  const f = await get((await params).id); if (!f?.cast) return no(404, "That character is gone.");
  if (Number(req.headers.get("content-length")) > MOST) return no(413, "That picture is too large.");
  const data = new Uint8Array(await req.arrayBuffer()), q = new URL(req.url).searchParams, [w, h] = ["w", "h"].map((k) => Number(q.get(k))), frame = FRAMES.find((x) => x === q.get("frame")), colour = (k: string) => (q.get(k) ?? "").split(",").map(Number), back = colour("back"), wear = colour("wear"), rgb = (c: number[]) => c.length === 3 && c.every((v) => v >= 0 && v <= 255);
  if (data.length > MOST) return no(413, "That picture is too large."); if (!PNG.every((b, i) => data[i] === b) || !frame || !(w >= 1 && w <= 4000 && h >= 1 && h <= 4000) || !rgb(back) || !rgb(wear)) return no(400, "That picture couldn't be read.");
  try { return Response.json(await addPose(f, data, { name: (q.get("name") ?? "").replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, 60), w: Math.round(w), h: Math.round(h), frame, back: `rgb(${back.map(Math.round).join()})`, wear: wear.map(Math.round) }), { status: 201 }); } catch (e) { return no(400, (e as Error).message); }
}
