import { add, list, no, own } from "@/lib/server/studio";
export const dynamic = "force-dynamic";
export async function GET() { return Response.json(await list()); }
export async function POST(req: Request) {
  if (!own(req)) return no(403, "Not allowed");
  const f = await add(await req.json().catch(() => ({})));
  return f ? Response.json(f, { status: 201 }) : no(400, "That doesn't look like a website link.");
}
