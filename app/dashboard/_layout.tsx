// app/dashboard/_layout.tsx
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  View,
  Text,
  Platform,
  StatusBar as RNStatusBar,
  AppState,
} from "react-native";
import { Audio } from "expo-av";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Redirect, Tabs } from "expo-router";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import Toast from "react-native-toast-message";

import { theme } from "@/theme";
import { useUserStore } from "@/store/userStore";
import { useBusinessClock } from "@/hooks/useBusinessClock";
import { currentOrder, reportIssue } from "@/util/fetcher";
import NewOrderAlert from "@/components/new-order-alert";
import { useSmartSocket } from "@/util/smart-socket";
import { Ringer } from "@/util/ringer";
import { config } from "@/config";

type AnyObj = Record<string, any>;

const ORDER_DEDUPE_MS = 5 * 60 * 1000;
const ORDER_SAFETY_POLL_MS = 30 * 1000;

function LayoutInner() {
  const insets = useSafeAreaInsets();

  // Narrow Zustand subscriptions
  const token = useUserStore((s) => s.token);
  const uuid = useUserStore((s) => s.uuid);
  const hasLoggedIn = useUserStore((s) => s.hasLoggedIn);
  const account = useUserStore((s) => s.account?.[0]);
  const setReload = useUserStore((s) => s.setReload);
  const issue = useUserStore((s) => s.issue);

  const soundRef = useRef<Audio.Sound | null>(null);
  const recentOrdersRef = useRef<Map<string, number>>(new Map());

  const [newOrder, setNewOrder] = useState<AnyObj | null>(null);
  const [playAudio, setPlayAudio] = useState(false);

  const { todayIdx } = useBusinessClock();

  // Stable primitive for open/closed state
  const hasScheduleToday = !!account?.timetable_json?.[todayIdx];
  const isOpenNow = hasScheduleToday;

  const shouldRedirect = !hasLoggedIn || !account;
  const offDay = !!account && !hasScheduleToday;

  const notificationSound = require("@/assets/audio/notifications.mp3");

  const getOrderKey = useCallback((data: AnyObj) => {
    const id =
      data?.id ??
      data?.orderId ??
      data?.order_id ??
      data?.purchase_id ??
      data?.data?.id ??
      data?.data?.orderId ??
      data?.data?.order_id;

    return id != null ? String(id) : "";
  }, []);

  const shouldAcceptOrder = useCallback(
    (data: AnyObj) => {
      const key = getOrderKey(data);
      if (!key) return true; // if payload has no id, allow it through

      const now = Date.now();
      const seen = recentOrdersRef.current;

      // cleanup old entries
      for (const [k, ts] of seen.entries()) {
        if (now - ts > ORDER_DEDUPE_MS) {
          seen.delete(k);
        }
      }

      const lastSeenAt = seen.get(key);
      if (lastSeenAt && now - lastSeenAt < ORDER_DEDUPE_MS) {
        return false;
      }

      seen.set(key, now);
      return true;
    },
    [getOrderKey],
  );

  const stopSound = useCallback(async () => {
    try {
      const current = soundRef.current;
      if (current) {
        await current.stopAsync();
        await current.unloadAsync();
      }
    } catch (err) {
      console.error("Failed to stop sound", err);
    } finally {
      soundRef.current = null;
      Ringer.stop();
    }
  }, []);

  const playSound = useCallback(async () => {
    try {
      if (Ringer.isActive()) return;
      if (soundRef.current) return;

      const audio = new Audio.Sound();
      await audio.loadAsync(notificationSound, { isLooping: true });
      await audio.playAsync();

      soundRef.current = audio;
      Ringer.start();
    } catch (err) {
      console.error("Audio error", err);
    }
  }, [notificationSound]);

  useEffect(() => {
    if (playAudio) {
      playSound();
    } else {
      stopSound();
    }
  }, [playAudio, playSound, stopSound]);

  useEffect(() => {
    return () => {
      stopSound().catch(() => {});
    };
  }, [stopSound]);

  const handleIncomingOrder = useCallback(
    (data: AnyObj) => {
      if (!shouldAcceptOrder(data)) {
        console.log("[orders] duplicate ignored", getOrderKey(data));
        return;
      }

      setNewOrder(data);
      setPlayAudio(true);
      setReload?.();
    },
    [getOrderKey, setReload, shouldAcceptOrder],
  );

  const pollMissedOrders = useCallback(async () => {
    const takeawayId = account?.id;
    if (!token || !takeawayId) return;

    const res = await currentOrder(token, takeawayId);
    const orders = Array.isArray(res?.data) ? res.data : [];
    const unaccepted = orders.find((order: AnyObj) => !order?.accepted);

    if (unaccepted) {
      handleIncomingOrder(unaccepted);
    }
  }, [account?.id, handleIncomingOrder, token]);

  useEffect(() => {
    if (!token || !account?.id || newOrder) return;

    const id = setInterval(() => {
      pollMissedOrders().catch((err) => {
        console.warn("[orders] missed-order poll failed", err);
      });
    }, ORDER_SAFETY_POLL_MS);

    return () => clearInterval(id);
  }, [account?.id, newOrder, pollMissedOrders, token]);

  const handleSuccessfulAlert = useCallback(async () => {
    setNewOrder(null);
    setPlayAudio(false);
    await stopSound();
  }, [stopSound]);

  // Issue reporter
  useEffect(() => {
    if (!issue) return;

    reportIssue(issue?.message, issue?.type).finally(() => {
      useUserStore.setState({ issue: null });
    });
  }, [issue]);

  // Stable socket options (primitives only)
  const socketOptions = useMemo(
    () => ({
      token: token || "",
      uuid: uuid || "",
      isOpenNow,
      onNewOrder: handleIncomingOrder,
      healthUrl: `${config.API}/health`,
      wsBaseUrl: config.WS,
      pollOrdersWhenDown: pollMissedOrders,
    }),
    [token, uuid, isOpenNow, handleIncomingOrder, pollMissedOrders],
  );

  const { hasInternet, backendOk, wsOpen, lastClose, refreshSocket } =
    useSmartSocket(socketOptions);

  // Banner text
  let bannerText: string | null = null;
  if (!hasInternet) {
    bannerText = "No Internet — trying to reconnect…";
  } else if (!wsOpen && lastClose?.reason) {
    bannerText =
      "Live order connection unavailable — checking for orders every few seconds.";
  } else if (!wsOpen && backendOk === false) {
    bannerText = "Connecting to MealNight server…";
  }

  // Foreground behavior: refresh app data and ask the socket to reconnect only
  // when its own stale check says the open connection has gone quiet.
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        try {
          setReload?.();
        } catch {}

        try {
          refreshSocket?.();
        } catch {}
      }
    });

    return () => sub.remove();
  }, [refreshSocket, setReload]);

  return (
    <>
      {shouldRedirect ? (
        <Redirect href="/onboarding" />
      ) : offDay ? (
        <SafeAreaView
          className="flex-1 bg-white"
          edges={["top", "left", "right"]}
        >
          <View className="w-full flex-1 justify-center items-center">
            <Text className="text-lg font-semibold text-slate-800">
              We are closed today
            </Text>
          </View>
        </SafeAreaView>
      ) : (
        <SafeAreaView
          className="flex-1 bg-white"
          edges={["top", "left", "right"]}
          style={{
            paddingTop:
              Platform.OS === "android"
                ? insets.top || RNStatusBar.currentHeight || 0
                : undefined,
          }}
        >
          {!!bannerText && (
            <View className="bg-red-50 border-b border-red-200 p-2 z-50">
              <Text className="text-xs text-red-600 text-center">
                {bannerText}
              </Text>
            </View>
          )}

          <Toast position="bottom" bottomOffset={48} />

          {newOrder ? (
            <NewOrderAlert order={newOrder} onClose={handleSuccessfulAlert} />
          ) : (
            <Tabs
              screenOptions={{
                tabBarActiveTintColor: theme.colorOrange,
                headerShown: false,
                header: () => null,
                title: "",
              }}
            >
              <Tabs.Screen
                name="index"
                options={{
                  title: "Home",
                  tabBarShowLabel: true,
                  tabBarIcon: ({ size, color }) => (
                    <MaterialCommunityIcons
                      name="chef-hat"
                      size={size}
                      color={color}
                    />
                  ),
                }}
              />
              <Tabs.Screen
                name="menu"
                options={{
                  title: "Menu",
                  tabBarShowLabel: true,
                  tabBarIcon: ({ size, color }) => (
                    <MaterialIcons name="menu-book" size={size} color={color} />
                  ),
                }}
              />
              <Tabs.Screen
                name="settings"
                options={{
                  headerShown: false,
                  header: () => null,
                  title: "Settings",
                  tabBarLabel: "Settings",
                  tabBarShowLabel: true,
                  tabBarAccessibilityLabel: "Settings",
                  tabBarIcon: ({ size, color }) => (
                    <MaterialIcons name="settings" size={size} color={color} />
                  ),
                }}
              />
              <Tabs.Screen
                name="profile"
                options={{
                  title: "Profile",
                  tabBarLabel: "Profile",
                  tabBarShowLabel: true,
                  tabBarIcon: ({ size, color }) => (
                    <MaterialIcons
                      name="account-circle"
                      size={size}
                      color={color}
                    />
                  ),
                }}
              />
              <Tabs.Screen
                name="print-style"
                options={{
                  href: null,
                  title: "Print",
                }}
              />
              <Tabs.Screen
                name="delivery"
                options={{
                  href: null,
                  title: "Delivery",
                }}
              />
              <Tabs.Screen
                name="cooking-time"
                options={{
                  href: null,
                  title: "Cooking time",
                }}
              />
              <Tabs.Screen
                name="opening-time"
                options={{
                  href: null,
                  title: "Opening hours",
                }}
              />
              <Tabs.Screen
                name="discount"
                options={{
                  href: null,
                  title: "Discount",
                }}
              />
            </Tabs>
          )}
        </SafeAreaView>
      )}
    </>
  );
}

export default function BoomTabLayout() {
  const [queryClient] = useState(() => new QueryClient());

  return (
    <QueryClientProvider client={queryClient}>
      <LayoutInner />
    </QueryClientProvider>
  );
}
