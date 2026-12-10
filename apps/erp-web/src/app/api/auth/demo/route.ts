import { demoSessionCookie, isDemoLoginEnabled } from "@/lib/erp-session";
import { ApiProblem, apiError } from "@/lib/tenant-api";

export const dynamic = "force-dynamic";

export async function POST() {
  if (!isDemoLoginEnabled()) return Response.json({ error: "Not found." }, { status: 404 });
  try {
    const cookie = demoSessionCookie();
    const response = Response.json({ authenticated: true, mode: "local-demo" });
    response.headers.append("Set-Cookie", `${cookie.name}=${cookie.value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${cookie.options.maxAge}${cookie.options.secure ? "; Secure" : ""}`);
    return response;
  } catch {
    return apiError(new ApiProblem(503, "Set ERP_SESSION_SECRET before enabling local demo sign-in."));
  }
}
