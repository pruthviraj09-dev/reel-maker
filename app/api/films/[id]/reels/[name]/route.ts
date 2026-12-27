import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { get, LIBRARY, no, own } from "@/lib/server/studio";
type Ctx = { params: Promise<{ id: string; name: string }> };
async function find({ params }: Ctx) {
  const { id, name } = await params, f = await get(id);
  return f && /^[a-z0-9-]{1,80}\.mp4$/.test(name) ? { dir: join(LIBRARY, f.id, "reels"), name } : null;
}
export async function GET(_: Request, ctx: Ctx) {
  const at = await find(ctx); if (!at) return no(404, "Not found");
  try { return new Response(new Uint8Array(await readFile(join(at.dir, at.name))), { headers: { "content-type": "video/mp4", "content-disposition": `attachment; filename="${at.name}"` } }); }
  catch { return no(404, "Not found"); }
}
export async function PUT(req: Request, ctx: Ctx) {
  if (!own(req)) return no(403, "Not allowed");
  const at = await find(ctx); if (!at) return no(404, "Not found");
  await mkdir(at.dir, { recursive: true }); await writeFile(join(at.dir, at.name), new Uint8Array(await req.arrayBuffer()));
  return Response.json({ path: join(at.dir, at.name) });
}
