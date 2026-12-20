import { centralAccessAllowed } from "../../../lib/central-access";
export const dynamic = "force-dynamic";
// Checks only an explicitly configured synthetic tenant and is unavailable in production.
export async function GET() {
  const id = process.env.CENTRAL_HOMOLOGATION_TENANT_ID;
  const headers = { "Cache-Control": "no-store" };
  if (process.env.VERCEL_ENV !== "preview" || process.env.CENTRAL_ACCESS_ENABLED !== "true" || !id)
    return Response.json({error:"Not found"}, {status:404,headers});
  return Response.json({product:"gt_gestao_equipes", allowed:await centralAccessAllowed(id)}, {headers});
}
