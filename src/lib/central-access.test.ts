import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only",()=>({}));
import { centralAccessAllowed } from "./central-access";
afterEach(()=>{vi.unstubAllEnvs();vi.unstubAllGlobals();});
function configure(){vi.stubEnv("CENTRAL_ACCESS_ENABLED","true");vi.stubEnv("CENTRAL_ACCESS_URL","https://central.example");vi.stubEnv("CENTRAL_ACCESS_TOKEN","a".repeat(64));}
describe("Central Gestão Tech",()=>{
  it("opt-in preserves existing environments",async()=>{vi.stubEnv("CENTRAL_ACCESS_ENABLED","false");const fetch=vi.fn();vi.stubGlobal("fetch",fetch);expect(await centralAccessAllowed("tenant1")).toBe(true);expect(fetch).not.toHaveBeenCalled();});
  it("only explicit allow, scoped by product and tenant, no cache",async()=>{configure();const fetch=vi.fn(async()=>new Response(JSON.stringify({allowed:true})));vi.stubGlobal("fetch",fetch);expect(await centralAccessAllowed("tenant1")).toBe(true);expect(fetch).toHaveBeenCalledWith(expect.any(URL),expect.objectContaining({cache:"no-store",body:JSON.stringify({product:"gt_gestao_equipes",tenantId:"tenant1"})}));});
  it("blocks revoked tenant, unknown response and outage",async()=>{configure();vi.stubGlobal("fetch",vi.fn(async()=>new Response(JSON.stringify({allowed:false}))));expect(await centralAccessAllowed("tenant1")).toBe(false);vi.stubGlobal("fetch",vi.fn(async()=>new Response("{}",{status:503})));expect(await centralAccessAllowed("tenant1")).toBe(false);vi.stubGlobal("fetch",vi.fn(async()=>{throw Error("network");}));expect(await centralAccessAllowed("tenant1")).toBe(false);});
  it("rejects missing token and invalid tenant",async()=>{configure();expect(await centralAccessAllowed("bad tenant")).toBe(false);vi.stubEnv("CENTRAL_ACCESS_TOKEN","");expect(await centralAccessAllowed("tenant1")).toBe(false);});
});
