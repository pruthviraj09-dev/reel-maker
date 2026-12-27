import { get, no, own, remove } from "@/lib/server/studio";
type Ctx = { params: Promise<{ id: string }> };
export async function GET(_: Request, { params }: Ctx) { const f = await get((await params).id); return f ? Response.json(f) : no(404, "That film is gone."); }
export async function DELETE(req: Request, { params }: Ctx) {
  if (!own(req)) return no(403, "Not allowed");
  const f = await get((await params).id); if (!f) return no(404, "That film is gone.");
  return (await remove(f)) ? Response.json({}) : no(409, "Stop filming first.");
}
