import { useEffect, useMemo, useRef, useState } from "react";
import { AppState, AppStateStatus } from "react-native";
import dayjs from "dayjs";

/**
 * Returns { todayIdx, now, tick } and updates once per minute,
 * and immediately on app resume (foreground).
 */
export function useBusinessClock() {
  const [now, setNow] = useState<number>(() => Date.now());
  const appState = useRef<AppStateStatus>(AppState.currentState);

  useEffect(() => {
    // Tick every minute (cheap) to catch midnight + timetable changes
    const i = setInterval(() => setNow(Date.now()), 60 * 1000);
    return () => clearInterval(i);
  }, []);

  useEffect(() => {
    const sub = AppState.addEventListener("change", (next) => {
      if (appState.current.match(/inactive|background/) && next === "active") {
        // immediate refresh when user returns
        setNow(Date.now());
      }
      appState.current = next;
    });
    return () => sub.remove();
  }, []);

  const todayIdx = useMemo(() => dayjs(now).day(), [now]);

  return { now, todayIdx, tick: () => setNow(Date.now()) };
}
