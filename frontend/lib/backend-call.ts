export type BackendResult = { ok: boolean; data: Record<string, unknown> };

export async function callBackend(path: string, body: unknown): Promise<BackendResult> {
  const response = await fetch(`${process.env.BACKEND_INTERNAL_URL}${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Internal-API-Key": process.env.INTERNAL_API_KEY!,
    },
    body: JSON.stringify(body),
    cache: "no-store",
  });

  const data = await response.json().catch(() => ({}));
  return { ok: response.ok, data };
}