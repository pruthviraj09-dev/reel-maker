import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { clipFrame, get, LIBRARY, no } from "@/lib/server/studio";
export async function GET(_: Request, { params }: { params: Promise<{ id: string; name: string }> }) {
  const { id, name } = await params, f = await get(id), part = /^(\d{5})(?:-(\d{3}))?\.(jpg|png)$/.exec(name); if (!f || !part) return no(404, "Not found");
  try { const data = part[2] ? await clipFrame(f, +part[1], +part[2]) : await readFile(join(LIBRARY, f.id, "frames", name)); return data ? new Response(new Uint8Array(data), { headers: { "content-type": `image/${part[3] === "png" ? "png" : "jpeg"}`, "cache-control": "private, max-age=86400" } }) : no(404, "Not found"); }
  catch { return no(404, "Not found"); }
}
