/*
|----------------------------------------------------
| MealNight EPOS Tablet — Home (orders list, print, summary)
|----------------------------------------------------
*/

import * as React from "react";
import { StatusBar } from "expo-status-bar";
import { MaterialIcons } from "@expo/vector-icons";
import dayjs from "dayjs";

import {
  ScrollView,
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  Pressable,
  RefreshControl,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useQuery } from "@tanstack/react-query";

import { useUserStore } from "@/store/userStore";
import { currentOrder } from "@/util/fetcher";
import { theme } from "@/theme";

import AlertOffLine from "@/components/alert-offline";
import NotifyUnAcceptedOrder from "@/components/alert-unaccepted-order";

import { printSalesSummary } from "@/services/printerService";

import OrderModal from "@/app/order-modal";

dayjs.locale("en-GB");

function formatMoney(pence: number) {
  return `£${(pence / 100).toFixed(2)}`;
}

function parseCustomerName(order: any): string {
  try {
    return JSON.parse(order.customer)?.name ?? "Customer";
  } catch {
    return "Customer";
  }
}

function paymentLabel(order: any): {
  label: string;
  icon: keyof typeof MaterialIcons.glyphMap;
} {
  const m = String(order?.payment_method ?? "").toLowerCase();
  if (m.includes("cash")) return { label: "Cash", icon: "payments" };
  if (m.includes("card")) return { label: "Card", icon: "credit-card" };
  return { label: "Payment", icon: "payment" };
}

export default function Index() {
  const token = useUserStore((s) => s.token);
  const account = useUserStore((s) => s.account?.[0]);
  const triggerReload = useUserStore((s) => s.reload);
  const setReload = useUserStore((s) => s.setReload);

  const timetable_json = account?.timetable_json;
  const is_operational = account?.is_operational;
  const id = account?.id as number | undefined;
  const todayInNumber = dayjs().day();
  const currentTimeTable = timetable_json?.[todayInNumber];

  const [order, setOrder] = React.useState<any>(null);
  const [showSummary, setShowSummary] = React.useState(false);
  const [summary, setSummary] = React.useState<null | {
    totalOrders: number;
    totalAmount: number;
    noOfCashOrders: number;
    totalCash: number;
    noOfCardOrders: number;
    totalCard: number;
  }>(null);

  const { data, isPending, isError, error, refetch, isRefetching } = useQuery({
    queryKey: ["currentOrders", token, id, triggerReload],
    queryFn: () => currentOrder(token || "", id!),
    enabled: !!token && !!id,
    refetchInterval: 5 * 60 * 1000,
    refetchOnReconnect: true,
    retry: 3,
    retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 15_000),
  });

  const orders = React.useMemo(() => (data?.data as any[]) ?? [], [data]);

  const sortedOrders = React.useMemo(() => {
    const copy = [...orders];
    copy.sort((a, b) => {
      if (!!a?.accepted !== !!b?.accepted) return a?.accepted ? 1 : -1;
      return (b?.id ?? 0) - (a?.id ?? 0);
    });
    return copy;
  }, [orders]);

  const {
    totalOrders,
    totalAmount,
    cashOrders,
    totalCash,
    cardOrders,
    totalCard,
  } = React.useMemo(() => {
    const totalOrders_ = orders.length;
    const totalAmount_ = orders.reduce(
      (acc: number, o: any) => acc + (o?.price ?? 0),
      0,
    );
    const cashOrders_ = orders.filter((o: any) =>
      String(o?.payment_method ?? "")
        .toLowerCase()
        .includes("cash"),
    );
    const totalCash_ = cashOrders_.reduce(
      (a: number, o: any) => a + (o?.price ?? 0),
      0,
    );
    const cardOrders_ = orders.filter((o: any) =>
      String(o?.payment_method ?? "")
        .toLowerCase()
        .includes("card"),
    );
    const totalCard_ = cardOrders_.reduce(
      (a: number, o: any) => a + (o?.price ?? 0),
      0,
    );
    return {
      totalOrders: totalOrders_,
      totalAmount: totalAmount_,
      cashOrders: cashOrders_,
      totalCash: totalCash_,
      cardOrders: cardOrders_,
      totalCard: totalCard_,
    };
  }, [orders]);

  const hasUnaccepted = React.useMemo(
    () => orders.some((o: any) => !o?.accepted),
    [orders],
  );

  const handleSuccessfulOrderAcceptance = () => {
    setOrder(null);
    setReload?.();
    refetch();
  };

  const handleSummary = () => {
    setShowSummary((s) => !s);
    setSummary({
      totalOrders,
      totalAmount,
      noOfCashOrders: cashOrders.length,
      totalCash,
      noOfCardOrders: cardOrders.length,
      totalCard,
    });
  };

  const handlePrintSummary = async () => {
    if (!summary) return;
    try {
      const when = dayjs().format("DD-MM-YYYY HH:mm");
      await printSalesSummary({
        title: "MEAL NIGHT SUMMARY",
        when,
        rows: [
          ["Cash Orders", String(summary.noOfCashOrders)],
          ["Card Orders", String(summary.noOfCardOrders)],
          ["Total Cash", `${(summary.totalCash / 100).toFixed(2)}`],
          ["Total Card", `${(summary.totalCard / 100).toFixed(2)}`],
          ["Total", `${(summary.totalAmount / 100).toFixed(2)}`],
        ],
        totals: [["TOTAL ORDERS", String(summary.totalOrders)]],
      });
      setShowSummary(false);
    } catch (e: any) {
      alert("Print failed: " + (e?.message ?? e));
    }
  };

  const businessName = account?.name ?? "Kitchen";

  if (!token || !id) {
    return (
      <View className="flex-1 justify-center items-center bg-stone-50 px-8">
        <MaterialIcons name="storefront" size={48} color="#a8a29e" />
        <Text className="text-stone-600 text-center mt-4 text-base">
          Sign in from onboarding to load orders.
        </Text>
        <StatusBar style="dark" />
      </View>
    );
  }

  if (isPending) {
    return (
      <View className="flex-1 justify-center items-center bg-stone-50 px-6">
        <ActivityIndicator size="large" color={theme.colorOrange} />
        <Text className="text-stone-800 font-semibold text-lg mt-4">
          Loading orders…
        </Text>
        <Text className="text-stone-500 text-sm mt-2 text-center">
          {"Fetching today's queue from MealNight"}
        </Text>
        <StatusBar style="dark" />
      </View>
    );
  }

  return (
    <SafeAreaView
      className="flex-1 bg-stone-100"
      edges={["left", "right", "bottom"]}
    >
      {order ? (
        <OrderModal
          takeawayName={account?.name}
          order={order}
          onSuccessfulPrint={handleSuccessfulOrderAcceptance}
        />
      ) : (
        <ScrollView
          className="flex-1"
          contentContainerStyle={{ paddingBottom: 28 }}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={() => refetch()}
              tintColor={theme.colorOrange}
              colors={[theme.colorOrange]}
            />
          }
        >
          <View className="px-4 pt-3">
            {/* Header */}
            <View className="mb-4">
              <Text className="text-xs font-semibold text-stone-500 uppercase tracking-wide">
                {dayjs().format("dddd D MMMM")}
              </Text>
              <Text className="text-xl font-bold text-stone-900 mt-1">
                {businessName}
              </Text>
            </View>

            {isError && (
              <View className="mb-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 flex-row items-start">
                <MaterialIcons name="error-outline" size={22} color="#b91c1c" />
                <View className="flex-1 ml-3">
                  <Text className="text-red-900 font-semibold text-sm">
                    {"Couldn't load orders"}
                  </Text>
                  <Text className="text-red-800/90 text-xs mt-1">
                    {(error as Error)?.message ??
                      "Check your connection and try again."}
                  </Text>
                  <Pressable
                    onPress={() => refetch()}
                    className="self-start mt-2 bg-red-700 rounded-lg px-3 py-1.5 active:opacity-90"
                  >
                    <Text className="text-white text-xs font-semibold">
                      Retry
                    </Text>
                  </Pressable>
                </View>
              </View>
            )}

            {/* Dashboard — single border + radius (no top accent bar) */}
            <Pressable
              onPress={handleSummary}
              android_ripple={{ color: "rgba(0,0,0,0.06)" }}
              className="rounded-2xl border border-stone-200 bg-white mb-4 shadow-sm"
            >
              <View className="p-4">
                <View className="flex-row items-start justify-between">
                  <View className="flex-1 pr-3">
                    <Text className="text-stone-500 text-xs font-semibold uppercase tracking-wide">
                      Today
                    </Text>
                    <Text className="text-3xl font-extrabold text-stone-900 mt-1">
                      {totalOrders}{" "}
                      <Text className="text-lg font-bold text-stone-500">
                        {totalOrders === 1 ? "order" : "orders"}
                      </Text>
                    </Text>
                  </View>
                  <View className="items-end">
                    <Text className="text-stone-500 text-xs">Total take</Text>
                    <Text
                      className="text-xl font-bold mt-0.5"
                      style={{ color: theme.colorOrange }}
                    >
                      {formatMoney(totalAmount)}
                    </Text>
                  </View>
                </View>

                <View className="flex-row mt-4 gap-2">
                  <View className="flex-1 rounded-xl bg-stone-50 px-3 py-3 border border-stone-100">
                    <Text className="text-[11px] text-stone-500 font-medium">
                      Cash
                    </Text>
                    <Text className="text-base font-bold text-stone-900 mt-0.5">
                      {formatMoney(totalCash)}
                    </Text>
                    <Text className="text-[11px] text-stone-400 mt-0.5">
                      {cashOrders.length} order
                      {cashOrders.length !== 1 ? "s" : ""}
                    </Text>
                  </View>
                  <View className="flex-1 rounded-xl bg-stone-50 px-3 py-3 border border-stone-100">
                    <Text className="text-[11px] text-stone-500 font-medium">
                      Card
                    </Text>
                    <Text className="text-base font-bold text-stone-900 mt-0.5">
                      {formatMoney(totalCard)}
                    </Text>
                    <Text className="text-[11px] text-stone-400 mt-0.5">
                      {cardOrders.length} order
                      {cardOrders.length !== 1 ? "s" : ""}
                    </Text>
                  </View>
                </View>

                <View className="flex-row items-center justify-center mt-4 pt-3 border-t border-stone-200">
                  <MaterialIcons
                    name={showSummary ? "expand-less" : "expand-more"}
                    size={18}
                    color="#78716c"
                  />
                  <Text className="text-stone-600 text-xs font-semibold ml-1">
                    {showSummary ? "Hide summary" : "Sales summary & print"}
                  </Text>
                </View>
              </View>
            </Pressable>

            <NotifyUnAcceptedOrder
              hasOrderNotAccepted={hasUnaccepted}
              currentTimeTable={currentTimeTable}
            />
            {!is_operational && <AlertOffLine />}

            {showSummary && summary && (
              <View className="mb-4 p-4 border border-stone-200 rounded-2xl bg-stone-50/50">
                <Text className="text-sm font-bold text-stone-800 mb-3">
                  Breakdown
                </Text>
                <View className="flex-row justify-between items-center py-1.5 border-b border-stone-100">
                  <Text className="text-sm text-stone-600">Cash orders</Text>
                  <Text className="text-sm font-semibold text-stone-900">
                    {summary.noOfCashOrders} · {formatMoney(summary.totalCash)}
                  </Text>
                </View>
                <View className="flex-row justify-between items-center py-1.5 border-b border-stone-100">
                  <Text className="text-sm text-stone-600">Card orders</Text>
                  <Text className="text-sm font-semibold text-stone-900">
                    {summary.noOfCardOrders} · {formatMoney(summary.totalCard)}
                  </Text>
                </View>
                <View className="flex-row justify-between items-center py-2">
                  <Text className="text-sm font-semibold text-stone-800">
                    Total
                  </Text>
                  <Text className="text-base font-bold text-stone-900">
                    {formatMoney(summary.totalAmount)}
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={handlePrintSummary}
                  className="bg-stone-900 rounded-xl px-4 py-3.5 mt-2 items-center active:opacity-90"
                >
                  <Text className="text-sm font-semibold text-white">
                    Print summary
                  </Text>
                </TouchableOpacity>
              </View>
            )}

            {/* Queue heading + helper under title */}
            <View className="flex-row justify-between items-start mb-3">
              <View className="flex-1 pr-3">
                <View className="flex-row items-center flex-wrap">
                  <Text className="text-stone-900 font-bold text-lg">
                    Queue
                  </Text>
                  <View className="ml-2 min-w-[26px] px-2 py-0.5 rounded-full bg-stone-200 items-center justify-center">
                    <Text className="text-stone-800 text-xs font-bold">
                      {totalOrders}
                    </Text>
                  </View>
                </View>
                <Text className="text-stone-600 text-sm mt-1.5 leading-5">
                  Tap an order to open details and print.
                </Text>
              </View>
              <Pressable
                onPress={() => refetch()}
                disabled={isRefetching}
                android_ripple={{ color: "rgba(0,0,0,0.08)", borderless: true }}
                className={`flex-row items-center rounded-xl px-3 py-2 border ${
                  isRefetching
                    ? "border-stone-300 bg-stone-200/60"
                    : "border-stone-200 bg-white"
                }`}
              >
                {isRefetching ? (
                  <>
                    <ActivityIndicator size="small" color={theme.colorOrange} />
                    <Text className="text-stone-700 text-xs ml-2 font-medium">
                      Refreshing…
                    </Text>
                  </>
                ) : (
                  <>
                    <MaterialIcons name="refresh" size={18} color="#0f172a" />
                    <Text className="text-stone-900 text-xs ml-2 font-semibold">
                      Refresh
                    </Text>
                  </>
                )}
              </Pressable>
            </View>

            {/* Empty vs list */}
            {sortedOrders.length === 0 ? (
              <View className="items-center justify-center py-12 px-6 rounded-2xl border border-dashed border-stone-300 bg-white">
                <View
                  className="w-20 h-20 rounded-full items-center justify-center mb-4"
                  style={{ backgroundColor: `${theme.colorOrange}18` }}
                >
                  <MaterialIcons
                    name="receipt-long"
                    size={40}
                    color={theme.colorOrange}
                  />
                </View>
                <Text className="text-xl font-bold text-stone-900 text-center">
                  {"You're all caught up"}
                </Text>
                <Text className="text-stone-600 text-sm text-center mt-2 leading-5 max-w-sm">
                  No orders in the queue right now. New orders appear here
                  automatically, or pull down to refresh.
                </Text>
                <Pressable
                  onPress={() => refetch()}
                  className="mt-6 flex-row items-center rounded-full border-2 px-5 py-2.5 active:opacity-80"
                  style={{ borderColor: theme.colorOrange }}
                >
                  <MaterialIcons
                    name="sync"
                    size={18}
                    color={theme.colorOrange}
                  />
                  <Text
                    className="ml-2 font-semibold text-sm"
                    style={{ color: theme.colorOrange }}
                  >
                    Check for orders
                  </Text>
                </Pressable>
              </View>
            ) : (
              <View className="gap-3">
                {sortedOrders.map((o: any) => {
                  const customerName = parseCustomerName(o);
                  const pay = paymentLabel(o);
                  const needsAction = !o?.accepted;

                  return (
                    <TouchableOpacity
                      key={o.id}
                      activeOpacity={0.85}
                      onPress={() => setOrder(o)}
                      className="rounded-2xl bg-white border border-stone-200 overflow-hidden shadow-sm"
                    >
                      <View className="flex-row">
                        <View
                          className="w-1.5"
                          style={{
                            backgroundColor: needsAction
                              ? theme.colorOrange
                              : "#22c55e",
                          }}
                        />
                        <View className="flex-1 p-3.5">
                          <View className="flex-row items-start justify-between">
                            <View className="flex-1 pr-2">
                              <Text className="text-xs font-bold text-stone-400">
                                ORDER #{o.id}
                              </Text>
                              <Text
                                className="text-lg font-bold text-stone-900 mt-0.5"
                                numberOfLines={1}
                              >
                                {customerName}
                              </Text>
                            </View>
                            <Text className="text-lg font-extrabold text-stone-900">
                              {formatMoney(o.price ?? 0)}
                            </Text>
                          </View>

                          <View className="flex-row flex-wrap items-center mt-3 gap-2">
                            <View className="flex-row items-center rounded-full bg-stone-100 px-2.5 py-1">
                              <MaterialIcons
                                name={pay.icon}
                                size={14}
                                color="#57534e"
                              />
                              <Text className="text-xs font-semibold text-stone-700 ml-1">
                                {pay.label}
                              </Text>
                            </View>
                            <View
                              className={`flex-row items-center rounded-full px-2.5 py-1 ${
                                needsAction ? "bg-amber-100" : "bg-emerald-100"
                              }`}
                            >
                              <MaterialIcons
                                name={needsAction ? "schedule" : "check-circle"}
                                size={14}
                                color={needsAction ? "#b45309" : "#15803d"}
                              />
                              <Text
                                className={`text-xs font-bold ml-1 ${
                                  needsAction
                                    ? "text-amber-900"
                                    : "text-emerald-900"
                                }`}
                              >
                                {needsAction ? "Needs action" : "Accepted"}
                              </Text>
                            </View>
                          </View>
                        </View>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}
          </View>
        </ScrollView>
      )}

      <StatusBar style="dark" />
    </SafeAreaView>
  );
}
