import { addDrawn, no, own } from "@/lib/server/studio";
export async function POST(req: Request) {
  if (!own(req)) return no(403, "Not allowed");
  const f = await addDrawn(await req.json().catch(() => ({}))); return f ? Response.json(f, { status: 201 }) : no(400, "Choose lyrics or a chat.");
}
