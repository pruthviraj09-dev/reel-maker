import { get, no, own, stop } from "@/lib/server/studio";
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!own(req)) return no(403, "Not allowed");
  const f = await get((await params).id); if (!f) return no(404, "That film is gone.");
  await stop(f); return Response.json({});
}
