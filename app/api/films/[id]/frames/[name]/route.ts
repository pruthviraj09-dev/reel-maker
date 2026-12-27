import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { get, LIBRARY, no } from "@/lib/server/studio";
export async function GET(_: Request, { params }: { params: Promise<{ id: string; name: string }> }) {
  const { id, name } = await params, f = await get(id);
  if (!f || !/^\d{5}\.jpg$/.test(name)) return no(404, "Not found");
  try { return new Response(new Uint8Array(await readFile(join(LIBRARY, f.id, "frames", name))), { headers: { "content-type": "image/jpeg", "cache-control": "private, max-age=86400" } }); }
  catch { return no(404, "Not found"); }
}
