import "server-only";
/** Server-only integration. Never expose configuration or tokens to client code. */
export async function centralAccessAllowed(tenantId: string): Promise<boolean> {
  // Explicit opt-in prevents breaking existing customer access before migration.
  if (process.env.CENTRAL_ACCESS_ENABLED !== "true") return true;
  const base=process.env.CENTRAL_ACCESS_URL;
  const secret=process.env.CENTRAL_ACCESS_TOKEN;
  if(!base || !secret || secret.length<32 || !/^[A-Za-z0-9_-]{1,128}$/.test(tenantId)) return false;
  try {
    const url=new URL("/api/access/check",base);
    if(url.protocol!=="https:" && !(url.protocol==="http:" && ["localhost","127.0.0.1"].includes(url.hostname) && process.env.NODE_ENV!=="production")) return false;
    const headers:Record<string,string>={"Content-Type":"application/json",Authorization:"Bearer "+secret};
    if (process.env.CENTRAL_ACCESS_VERCEL_OIDC === "true") {
      // The trusted-source rule is restricted to Preview -> Preview.
      if (process.env.VERCEL_ENV !== "preview") return false;
      const { headers: requestHeaders } = await import("next/headers");
      const oidc = (await requestHeaders()).get("x-vercel-oidc-token");
      if (!oidc) return false;
      headers["x-vercel-trusted-oidc-idp-token"] = oidc;
    } else if (process.env.CENTRAL_ACCESS_BYPASS_SECRET) {
      headers["x-vercel-protection-bypass"] = process.env.CENTRAL_ACCESS_BYPASS_SECRET;
    }
    const response=await fetch(url,{method:"POST",cache:"no-store",redirect:"error",headers,body:JSON.stringify({product:"gt_gestao_equipes",tenantId}),signal:AbortSignal.timeout(5000)});
    if(!response.ok) return false;
    const data=await response.json();
    return data?.allowed===true;
  } catch {return false;}
}

