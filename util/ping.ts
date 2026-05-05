import NetInfo from "@react-native-community/netinfo";

/** Lightweight health check — no native ping needed */
export async function ping(
  hostOrUrl = "https://www.google.com/generate_204",
  timeoutMs = 3000,
) {
  const net = await NetInfo.fetch();
  if (!net.isConnected) return { ok: false, reason: "offline" };

  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(hostOrUrl, { method: "GET", signal: ctrl.signal });
    return { ok: res.ok, status: res.status };
  } catch (e: any) {
    return {
      ok: false,
      reason: e?.name === "AbortError" ? "timeout" : "error",
    };
  } finally {
    clearTimeout(t);
  }
}
