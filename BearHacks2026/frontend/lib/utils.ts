export function validateTikTokUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.hostname.includes("tiktok.com");
  } catch {
    return false;
  }
}

export async function submitUrl(url: string): Promise<{ ok: boolean; error?: string }> {
  const res = await fetch("/api/process-video", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url }),
  });

  if (res.ok) return { ok: true };

  const body = await res.json().catch(() => ({}));
  return { ok: false, error: body.message ?? body.error ?? "Extraction failed" };
}
