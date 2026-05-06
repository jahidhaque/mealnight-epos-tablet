// src/util/smart-socket.ts
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import NetInfo from "@react-native-community/netinfo";
import { AppState, AppStateStatus } from "react-native";
import useWebSocket, { ReadyState } from "react-use-websocket";

type AnyObj = Record<string, any>;

function withQuery(
  base: string,
  qs: Record<string, string | number | boolean | null | undefined>,
) {
  const u = new URL(base);
  Object.entries(qs).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== "") {
      u.searchParams.set(k, String(v));
    }
  });
  return u.toString();
}

const JITTER = (ms: number) => Math.floor(ms * (0.75 + Math.random() * 0.5));
const SERVER_GATEWAY_BACKOFF_MS = 2 * 60_000;

function redactWsUrl(input: string | null) {
  if (!input) return input;
  try {
    const u = new URL(input);
    if (u.searchParams.has("token")) {
      u.searchParams.set("token", "[redacted]");
    }
    return u.toString();
  } catch {
    return input.replace(/token=[^&]+/i, "token=[redacted]");
  }
}

function isGatewayFailure(reason: string) {
  return /502|503|504|bad gateway|service unavailable|gateway timeout/i.test(
    reason,
  );
}

async function probe(url: string, ms = 3000): Promise<boolean> {
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), ms);
    const res = await fetch(url, { method: "GET", signal: ctrl.signal });
    clearTimeout(t);
    return res.ok;
  } catch {
    return false;
  }
}

export type SmartSocketArgs = {
  token?: string | null;
  uuid?: string | null;
  isOpenNow?: boolean;
  onNewOrder: (data: AnyObj) => void;
  healthUrl?: string;
  pollOrdersWhenDown?: () => Promise<void>;
  pollIntervalMs?: number;
  wsBaseUrl?: string;
};

export function useSmartSocket({
  token,
  uuid,
  isOpenNow = true,
  onNewOrder,
  healthUrl,
  pollOrdersWhenDown,
  pollIntervalMs = 8000,
  wsBaseUrl = "wss://ws.mealnight.com/order-queue",
}: SmartSocketArgs) {
  // Internet reachability
  const [hasInternet, setHasInternet] = useState(true);

  useEffect(() => {
    const sub = NetInfo.addEventListener((state) => {
      const reachable =
        state.isInternetReachable == null
          ? !!state.isConnected
          : !!state.isInternetReachable;

      setHasInternet(reachable);
    });

    return () => sub();
  }, []);

  // Backend health: banner only, never used to gate socket
  const [backendOk, setBackendOk] = useState<boolean | null>(null);

  useEffect(() => {
    if (!healthUrl) {
      setBackendOk(true);
      return;
    }

    let alive = true;

    const tick = async () => {
      if (!hasInternet) {
        if (alive) setBackendOk(false);
        return;
      }

      const ok = await probe(healthUrl, 2500);
      if (alive) setBackendOk(ok);
    };

    tick();
    const id = setInterval(tick, 30_000);

    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [healthUrl, hasInternet]);

  // Socket enabled gate
  const enabled = !!token && !!uuid && !!isOpenNow && hasInternet;

  // Controlled reconnect version
  const [wsVersion, setWsVersion] = useState(0);
  const [lastClose, setLastClose] = useState<{
    code: number;
    reason: string;
    at: number;
  } | null>(null);
  const lastBumpAt = useRef(0);
  const reconnectReasonRef = useRef<string>("initial");
  const serverBackoffUntilRef = useRef(0);
  const BUMP_COOLDOWN_MS = 30_000;

  const bumpVersion = useCallback((reason: string) => {
    const now = Date.now();

    if (now - lastBumpAt.current < BUMP_COOLDOWN_MS) {
      console.warn("⏳ Reconnect cooldown; skip bump:", reason);
      return false;
    }

    lastBumpAt.current = now;
    reconnectReasonRef.current = reason;
    console.warn("🔁 Forcing WS reconnect:", reason);
    setWsVersion((v) => v + 1);
    return true;
  }, []);

  const url = useMemo(() => {
    if (!enabled) return null;
    return withQuery(wsBaseUrl, { token, uuid, v: wsVersion });
  }, [enabled, wsBaseUrl, token, uuid, wsVersion]);

  // Refs
  const appState = useRef<AppStateStatus>(AppState.currentState);
  const sendRef = useRef<(msg: string) => void>(() => {});
  const socketRef = useRef<WebSocket | null>(null);
  const lastReadyStateRef = useRef<ReadyState>(ReadyState.UNINSTANTIATED);

  // Recent message dedupe - conservative and ID-only
  const seenOrdersRef = useRef<Map<string, number>>(new Map());

  useEffect(() => {
    const t = setInterval(() => {
      const now = Date.now();
      for (const [k, ts] of seenOrdersRef.current.entries()) {
        if (now - ts > 5 * 60_000) {
          seenOrdersRef.current.delete(k);
        }
      }
    }, 60_000);

    return () => clearInterval(t);
  }, []);

  // Heartbeat refs
  const lastServerMsgAt = useRef<number>(0);
  const lastPongAt = useRef<number>(0);
  const lastPingAt = useRef<number>(0);

  const HEARTBEAT_MS = 25_000;
  const STALE_AFTER_MS = 90_000;
  const FAST_PONG_WAIT_MS = 20_000;

  const staleArmedRef = useRef(true);
  const armStale = useCallback(() => {
    staleArmedRef.current = true;
  }, []);
  const disarmStale = useCallback(() => {
    staleArmedRef.current = false;
  }, []);

  const getOrderKey = useCallback((msg: AnyObj) => {
    const id = msg?.order_id ?? msg?.orderId ?? msg?.id ?? msg?.purchase_id;

    return id != null ? String(id) : "";
  }, []);

  const { sendMessage, getWebSocket, readyState } = useWebSocket(url, {
    // Important: do NOT share for a critical device socket
    share: false,
    retryOnError: true,
    reconnectAttempts: Infinity,
    reconnectInterval: (attempt) => {
      const serverBackoffMs = serverBackoffUntilRef.current - Date.now();
      if (serverBackoffMs > 0) {
        return serverBackoffMs;
      }
      return JITTER(Math.min(30_000, 1000 * 2 ** attempt));
    },
    shouldReconnect: () => enabled,

    onOpen: () => {
      const now = Date.now();

      lastServerMsgAt.current = now;
      lastPongAt.current = now;
      lastPingAt.current = 0;
      armStale();

      try {
        sendRef.current(JSON.stringify({ type: "hello", ts: now, uuid }));
      } catch {}

      console.log("✅ WebSocket connected:", {
        url: redactWsUrl(url),
        reason: reconnectReasonRef.current,
      });
      setLastClose(null);
    },

    onClose: (e) => {
      const reason = e.reason || "WebSocket closed before upgrade";
      if (isGatewayFailure(reason)) {
        serverBackoffUntilRef.current = Date.now() + SERVER_GATEWAY_BACKOFF_MS;
      }

      setLastClose({
        code: e.code,
        reason,
        at: Date.now(),
      });

      console.warn("🔌 WS closed", {
        code: e.code,
        reason,
        wasClean: e.wasClean,
        nextRetryAfterMs: Math.max(
          0,
          serverBackoffUntilRef.current - Date.now(),
        ),
      });

      if (pollOrdersWhenDown) {
        setTimeout(() => {
          pollOrdersWhenDown().catch(() => {});
        }, 200);
      }
    },

    onError: (e) => {
      console.warn("🛑 WS error", {
        message: (e as any)?.message ?? "WebSocket connection failed",
        url: redactWsUrl(url),
      });
    },

    onMessage: (event) => {
      const raw = (event as MessageEvent).data;
      if (typeof raw !== "string") return;

      lastServerMsgAt.current = Date.now();
      disarmStale();

      try {
        const msg = JSON.parse(raw);

        if (msg?.type === "ack" || msg?.type === "pong") {
          lastPongAt.current = Date.now();
          return;
        }

        if (
          msg?.type === "order.new" ||
          msg?.cart ||
          msg?.order_id ||
          msg?.orderId
        ) {
          const key = getOrderKey(msg);

          if (!key) {
            // no stable id — let caller decide
            onNewOrder(msg);
            return;
          }

          if (seenOrdersRef.current.has(key)) {
            console.log("[ws] duplicate order ignored", key);
            return;
          }

          seenOrdersRef.current.set(key, Date.now());
          onNewOrder(msg);
          return;
        }
      } catch (err) {
        console.warn("Invalid WS message", err);
      }
    },
  });

  useEffect(() => {
    sendRef.current = (s: string) => {
      try {
        sendMessage(s);
      } catch {}
    };
  }, [sendMessage]);

  useEffect(() => {
    socketRef.current = getWebSocket() ?? null;
  }, [getWebSocket, readyState]);

  useEffect(() => {
    lastReadyStateRef.current = readyState;
  }, [readyState]);

  const wsOpen = readyState === ReadyState.OPEN;

  // Heartbeat & stale detection
  useEffect(() => {
    const id = setInterval(() => {
      const now = Date.now();
      const open = socketRef.current?.readyState === WebSocket.OPEN;

      if (open && now - lastPingAt.current > HEARTBEAT_MS) {
        lastPingAt.current = now;
        sendRef.current(JSON.stringify({ type: "ping", ts: now }));
      }

      if (open) {
        const sinceActivity =
          now - Math.max(lastPongAt.current, lastServerMsgAt.current);

        if (sinceActivity > STALE_AFTER_MS) {
          bumpVersion("stale socket; no activity over threshold");
          disarmStale();
        }
      }
    }, 3000);

    return () => clearInterval(id);
  }, [bumpVersion, disarmStale]);

  // App foreground: only probe/reconnect if needed
  useEffect(() => {
    const handleAppStateChange = (next: AppStateStatus) => {
      const wasBG = /inactive|background/.test(appState.current);
      appState.current = next;

      if (!(wasBG && next === "active")) return;
      if (!enabled) return;

      const open = socketRef.current?.readyState === WebSocket.OPEN;

      if (!open) {
        bumpVersion("resume while socket not open");
        return;
      }

      const now = Date.now();
      lastPingAt.current = now;
      armStale();
      sendRef.current(
        JSON.stringify({ type: "ping", reason: "resume", ts: now }),
      );

      setTimeout(() => {
        const sinceActivity =
          Date.now() - Math.max(lastPongAt.current, lastServerMsgAt.current);
        const stillOpen = socketRef.current?.readyState === WebSocket.OPEN;

        if (
          stillOpen &&
          sinceActivity > FAST_PONG_WAIT_MS &&
          staleArmedRef.current
        ) {
          bumpVersion("resume ping got no response");
          disarmStale();
        }
      }, FAST_PONG_WAIT_MS + 500);
    };

    const sub = AppState.addEventListener("change", handleAppStateChange);
    return () => sub.remove();
  }, [enabled, bumpVersion, armStale, disarmStale]);

  // Network recovery: reconnect only if socket is not healthy
  useEffect(() => {
    if (!enabled || !hasInternet) return;

    const open = socketRef.current?.readyState === WebSocket.OPEN;

    if (!open) {
      bumpVersion("internet recovered while socket not open");
      return;
    }

    const now = Date.now();
    lastPingAt.current = now;
    armStale();
    sendRef.current(
      JSON.stringify({ type: "ping", reason: "net-recovered", ts: now }),
    );

    const t = setTimeout(() => {
      const sinceActivity =
        Date.now() - Math.max(lastPongAt.current, lastServerMsgAt.current);
      const stillOpen = socketRef.current?.readyState === WebSocket.OPEN;

      if (
        stillOpen &&
        sinceActivity > FAST_PONG_WAIT_MS &&
        staleArmedRef.current
      ) {
        bumpVersion("internet recovered but socket stayed stale");
        disarmStale();
      }
    }, FAST_PONG_WAIT_MS + 500);

    return () => clearTimeout(t);
  }, [enabled, hasInternet, bumpVersion, armStale, disarmStale]);

  // Optional polling while WS is down
  useEffect(() => {
    if (!pollOrdersWhenDown) return;

    let id: NodeJS.Timer | null = null;

    const start = () => {
      if (id) return;

      id = setInterval(async () => {
        const open = socketRef.current?.readyState === WebSocket.OPEN;
        if (!open) {
          try {
            await pollOrdersWhenDown();
          } catch {}
        }
      }, pollIntervalMs);
    };

    const stop = () => {
      if (id) {
        clearInterval(id);
        id = null;
      }
    };

    if (readyState !== ReadyState.OPEN) start();
    else stop();

    return () => stop();
  }, [readyState, pollOrdersWhenDown, pollIntervalMs]);

  // Safe external refresh:
  // reconnect only if the socket is not open OR appears stale.
  const refreshSocket = useCallback(() => {
    const open = socketRef.current?.readyState === WebSocket.OPEN;

    if (!open) {
      bumpVersion("manual refresh while not open");
      return;
    }

    const sinceActivity =
      Date.now() - Math.max(lastPongAt.current, lastServerMsgAt.current);

    if (sinceActivity > FAST_PONG_WAIT_MS) {
      bumpVersion("manual refresh while stale");
    } else {
      console.log("✅ refreshSocket skipped; socket looks healthy");
    }
  }, [bumpVersion]);

  return {
    hasInternet,
    backendOk: backendOk ?? true,
    wsOpen,
    readyState,
    url,
    lastClose,
    refreshSocket,
  };
}
