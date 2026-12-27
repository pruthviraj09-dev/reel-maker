import { addCast, no, own } from "@/lib/server/studio";
export async function POST(req: Request) {
  if (!own(req)) return no(403, "Not allowed");
  return Response.json(await addCast(await req.json().catch(() => ({}))), { status: 201 });
}
