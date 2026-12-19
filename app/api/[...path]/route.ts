import { handle } from "../../../lib/server/api";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ path: string[] }> };
const run = async (request: Request, ctx: Ctx) =>
  handle(request, (await ctx.params).path);
export { run as GET, run as POST, run as PUT, run as DELETE };
