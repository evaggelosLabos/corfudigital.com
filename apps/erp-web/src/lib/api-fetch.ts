const basePath = (process.env.NEXT_PUBLIC_BASE_PATH || "").replace(/\/$/, "");

/** Prefix ERP API calls when this app is mounted below the Corfu Digital website. */
export function apiFetch(input: string, init?: RequestInit) {
  const alreadyPrefixed = basePath && input.startsWith(`${basePath}/`);
  const target = basePath && input.startsWith("/api/") && !alreadyPrefixed ? `${basePath}${input}` : input;
  return fetch(target, init);
}
