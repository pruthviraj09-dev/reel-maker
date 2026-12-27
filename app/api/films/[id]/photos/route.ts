import { addPhoto, get, no, own } from "@/lib/server/studio";
const PHOTO = 20_000_000, CLIP = 250_000_000, FRAMES = 450;
const jpeg = (d: Uint8Array) => d[0] === 0xff && d[1] === 0xd8;
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!own(req)) return no(403, "Not allowed");
  const f = await get((await params).id); if (!f?.photos) return no(404, "That set of photos is gone.");
  const q = new URL(req.url).searchParams, moving = q.has("clip"), most = moving ? CLIP : PHOTO, big = () => no(413, moving ? "That video is too large." : "That photo is too large.");
  if (Number(req.headers.get("content-length")) > most) return big();
  const data = new Uint8Array(await req.arrayBuffer()), [w, h, x, y] = ["w", "h", "x", "y"].map((k) => Number(q.get(k))); if (data.length > most) return big();
  const bad = no(400, moving ? "That video couldn't be read." : "That photo couldn't be read."); if (!(w >= 1 && w <= 8000 && h >= 1 && h <= 8000 && x >= 0 && x <= 1 && y >= 0 && y <= 1)) return bad;
  try {
    if (!moving) return jpeg(data) ? Response.json(await addPhoto(f, data, { w, h, x, y }), { status: 201 }) : bad;
    // The poster's size, how many frames, each frame's size, then the pictures themselves.
    if (data.length < 12) return bad; const v = new DataView(data.buffer), poster = v.getUint32(0, true), count = v.getUint32(4, true); if (count < 1 || count > FRAMES || data.length < 8 + count * 4 + poster) return bad;
    const sizes = data.slice(8, 8 + count * 4), body = 8 + count * 4 + poster; let sum = 0; for (let i = 0; i < count; i++) { if (!jpeg(data.subarray(body + sum, body + sum + 2))) return bad; sum += v.getUint32(8 + i * 4, true); } if (body + sum !== data.length || !jpeg(data.subarray(body - poster))) return bad;
    const clip = new Uint8Array(sizes.length + sum); clip.set(sizes); clip.set(data.subarray(body), sizes.length);
    return Response.json(await addPhoto(f, data.slice(body - poster, body), { w, h, x, y, clip: count }, clip), { status: 201 });
  } catch (e) { return no(400, (e as Error).message); }
}
