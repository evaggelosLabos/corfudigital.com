export const dynamic = "force-dynamic";

export async function POST() {
  return Response.json({ signedOut: true }, { headers: { "set-cookie": "corfu-erp-session=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0; Secure", "cache-control": "no-store" } });
}
