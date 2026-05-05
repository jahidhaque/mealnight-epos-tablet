/*
|----------------------------------------------------
| Order detail — accept, print, status updates
|----------------------------------------------------
*/

import React, { useState, useMemo, useRef } from "react";
import Feather from "@expo/vector-icons/Feather";
import {
  View,
  Text,
  ScrollView,
  Pressable,
  ActivityIndicator,
  StyleSheet,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { StatusBar } from "expo-status-bar";

import { useUserStore } from "@/store/userStore";
import Cart from "@/components/cart-list";
import { updateOrderStatus } from "@/util/fetcher";
import { printOrderReceipt } from "@/services/printerService";
import { normalizeDelivery } from "@/util/normalizeDelivery";
import { theme } from "@/theme";

import dayjs from "dayjs";

dayjs.locale("en-GB");

function moneyPence(pence: number) {
  return `£${(pence / 100).toFixed(2)}`;
}

const actionCardShadow = StyleSheet.create({
  wrap: {
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.07,
        shadowRadius: 8,
      },
      android: { elevation: 3 },
    }),
  },
});

export default function OrderModal({
  takeawayName,
  order,
  onSuccessfulPrint,
}: {
  takeawayName?: string;
  order: any;
  onSuccessfulPrint: () => void;
}) {
  const [isLoading, setLoading] = useState(false);
  const [isPrinting, setIsPrinting] = useState(false);
  const printLockRef = useRef(false);
  const store = useUserStore();
  const token = store.token;

  const deliveryMethod = useMemo(() => {
    try {
      return JSON.parse(order?.delivery_method || "{}");
    } catch {
      return {};
    }
  }, [order?.delivery_method]);

  const { Street, Postcode, mobile, method } = deliveryMethod as {
    Street?: string;
    Postcode?: string;
    mobile?: string;
    method?: string;
  };

  const methodLabel =
    method === "store_pickup"
      ? "Collection"
      : method === "home_delivery"
        ? "Delivery"
        : method
          ? String(method)
          : "—";

  const chawTimeRaw = order?.delivery_time ?? order?.deliveryTime ?? "asap";
  const chawTime =
    typeof chawTimeRaw === "string" ? chawTimeRaw : String(chawTimeRaw);

  let mealTime: string;

  if (chawTime !== "asap") {
    mealTime = chawTime.includes("requested at")
      ? chawTime.split("requested at").join(" ")
      : chawTime;
  } else if (chawTime.includes("as soon as possible")) {
    mealTime = chawTime;
  } else {
    const currentTime = dayjs();
    const addedTime = currentTime.add(
      method === "Collection" || method === "store_pickup" ? 20 : 30,
      "minute",
    );
    mealTime = `${addedTime.format("hh:mm A")}`;
  }

  const hour = String(mealTime).split(":")[0];
  const rawMinute = String(mealTime).split(":")[1];
  const minute = parseInt(rawMinute ?? "0", 10);
  const timeInterval = 10;

  const [newHour, setNewHour] = useState(() =>
    Number.isNaN(Number(hour)) ? 12 : Number(hour),
  );
  const [extraMinute, setMinute] = useState(() =>
    Number.isNaN(minute) ? 0 : minute,
  );
  const amPm = String(mealTime).trim().split(" ")[1] ?? "AM";

  const [foodTime, setFoodTime] = useState(() => {
    if (
      chawTime === "asap" ||
      (typeof chawTime === "string" && chawTime.includes("requested at")) ||
      (typeof chawTime === "string" && chawTime.includes("as soon as possible"))
    ) {
      return chawTime;
    }
    return `${newHour}:${extraMinute} ${amPm}`;
  });

  const addExtraTime = () => {
    let nextMinute = extraMinute + timeInterval;
    let nextHour = newHour;
    if (nextMinute >= 60) {
      nextHour = newHour + 1;
      nextMinute = 0;
    }
    setNewHour(nextHour);
    setMinute(nextMinute);
    setFoodTime(`${nextHour}:${nextMinute} ${amPm}`);
  };

  const parsedCart = useMemo(() => {
    try {
      return JSON.parse(order?.cart || "[]");
    } catch {
      return [];
    }
  }, [order?.cart]);

  const parsedCustomer = useMemo(() => {
    try {
      return JSON.parse(order?.customer || "{}");
    } catch {
      return {};
    }
  }, [order?.customer]);

  const paymentLabel = useMemo(() => {
    try {
      const pm = order?.paymentMethod
        ? JSON.parse(order.paymentMethod)
        : JSON.parse(order?.payment_method || "{}");
      const m = String(pm?.payment_method ?? "").toLowerCase();
      if (m.includes("cash")) return "Cash";
      if (m.includes("card")) return "Card";
      return pm?.payment_method ?? "—";
    } catch {
      return "—";
    }
  }, [order]);

  const totalPence =
    typeof order?.price === "number" ? order.price : Number(order?.price) || 0;

  const handlePrint = async () => {
    if (printLockRef.current) return;
    printLockRef.current = true;
    setIsPrinting(true);
    const st = useUserStore.getState();
    const numberOfCopy = st.NoPrintCopy || 1;

    try {
      const parsedCartForPrint = JSON.parse(order.cart) as {
        name: string;
        price: string;
        quantity: number;
      }[];

      const items = parsedCartForPrint.map((it) => {
        const pPennies = Math.round(
          Number(String(it.price).replace(",", ".")) * 100,
        );
        const qty = it.quantity || 1;
        return {
          name: it.name,
          qty,
          priceEachPennies: pPennies,
          totalPennies: pPennies * qty,
        };
      });

      const pm = order.paymentMethod
        ? JSON.parse(order.paymentMethod)
        : JSON.parse(order.payment_method);
      const paid = pm?.payment_method !== "cash";
      const totalPenniesPrint =
        typeof pm?.amount === "string"
          ? Math.round(parseFloat(pm.amount) * 100)
          : (order.price ?? items.reduce((a, it) => a + it.totalPennies, 0));

      const parsedCustomerPrint = JSON.parse(order.customer);
      const rawDelivery =
        typeof order.delivery_method === "string"
          ? JSON.parse(order.delivery_method)
          : order.delivery_method || {};

      let mobilePrint = rawDelivery?.mobile;
      if (!mobilePrint && typeof parsedCustomerPrint?.delivery === "string") {
        try {
          const d = JSON.parse(parsedCustomerPrint.delivery);
          mobilePrint = d?.mobile ?? mobilePrint;
        } catch {
          /* ignore */
        }
      }

      const delivery = normalizeDelivery(
        { ...rawDelivery, mobile: mobilePrint },
        parsedCartForPrint,
      );

      const createdAtDisplay = dayjs(order.created_at).format(
        "DD-MM-YYYY hh:mm a",
      );

      const deliveryTimeDisplay =
        typeof foodTime === "string" && foodTime.trim()
          ? foodTime
          : (order.delivery_time || order.deliveryTime || "").trim();

      await printOrderReceipt(
        {
          takeawayName: takeawayName || "Kitchen",
          orderId: order.id,
          createdAtDisplay,
          items,
          totalPennies: totalPenniesPrint,
          paid,
          customerName: parsedCustomerPrint?.name,
          customerMobile: delivery.mobile,
          deliveryMethod: delivery,
          deliveryTime: deliveryTimeDisplay || null,
          kitchenNote:
            order.kitchen_note && order.kitchen_note !== "null"
              ? String(order.kitchen_note)
              : null,
        },
        { copies: numberOfCopy },
      );

      if (!order.accepted) {
        await updateOrderStatus(st.token, order.id, "accepted", true).catch(
          () => {},
        );
      }
      setTimeout(onSuccessfulPrint, 200);
    } catch (err) {
      store.issue = {
        message: `Failed to print order ${order.id}. ${order.takeaway}`,
        type: "error " + String(err),
        action: "report",
      };
    } finally {
      printLockRef.current = false;
      setIsPrinting(false);
    }
  };

  const notifyUserAboutOrder = async (action: string) => {
    setLoading(true);
    try {
      switch (action) {
        case "on-the-way":
          await updateOrderStatus(token, order.id, "on-the-way", true);
          break;
        case "ready-for-collection":
          await updateOrderStatus(
            token,
            order.id,
            "ready-for-collection",
            true,
          );
          break;
        default:
          await updateOrderStatus(token, order.id, "completed", true);
          break;
      }
      onSuccessfulPrint();
    } finally {
      setLoading(false);
    }
  };

  if (!order) {
    return (
      <View className="w-full h-full flex justify-center items-center bg-stone-100">
        <ActivityIndicator size="large" color={theme.colorOrange} />
      </View>
    );
  }

  const addressLine =
    method === "store_pickup" || methodLabel === "Collection"
      ? "Customer collects"
      : [Street, Postcode].filter(Boolean).join(", ") || "—";

  const showOnTheWay = !order.is_completed && order.accepted && !order.is_ready;
  const showMarkDone = !order.is_completed && order.accepted;
  const printDividerBelow =
    order.accepted && !order.is_completed && (showOnTheWay || showMarkDone);
  const onTheWayDividerBelow = showOnTheWay && showMarkDone;

  return (
    <SafeAreaView
      className="flex-1 bg-stone-100"
      edges={["left", "right", "bottom"]}
    >
      <StatusBar style="dark" />

      {/* Header */}
      <View className="flex-row items-center justify-between px-3 border-b border-stone-200 bg-white">
        <Pressable
          onPress={onSuccessfulPrint}
          hitSlop={12}
          className="flex-row items-center py-2 pr-3"
          android_ripple={{ color: "rgba(0,0,0,0.06)" }}
        >
          <MaterialIcons name="arrow-back" size={22} color="#1c1917" />
          <Text className="text-[15px] font-semibold text-stone-800 ml-1">
            Back
          </Text>
        </Pressable>
        <View className="flex-1 items-center px-2 min-w-0">
          <Text className="text-[10px] font-bold text-stone-600 uppercase tracking-wider">
            Order
          </Text>
          <Text
            className="text-xl font-extrabold text-stone-950 tabular-nums mt-0.5"
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.85}
          >
            #{order.id}
          </Text>
        </View>
        <View
          className={`rounded-full px-2.5 py-1 ${
            order.accepted ? "bg-emerald-100" : "bg-amber-100"
          }`}
        >
          <Text
            className={`text-xs font-bold ${
              order.accepted ? "text-emerald-900" : "text-amber-900"
            }`}
          >
            {order.accepted ? "Accepted" : "Action needed"}
          </Text>
        </View>
      </View>

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingBottom: 28 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View className="px-4 pt-4">
          {!!takeawayName && (
            <View className="mb-5 rounded-2xl border border-stone-200 bg-white px-4 py-3.5 shadow-sm">
              <Text className="text-[10px] font-bold text-stone-500 uppercase tracking-wider mb-1">
                Restaurant
              </Text>
              <Text
                className="text-[19px] font-bold text-stone-950 leading-6"
                numberOfLines={3}
              >
                {takeawayName}
              </Text>
            </View>
          )}

          <Text className="text-[11px] font-bold text-stone-600 uppercase tracking-wide mb-2">
            Items
          </Text>
          <Cart cart={parsedCart} />

          <View className="mt-4 rounded-2xl border border-stone-200 bg-white px-4 py-4">
            <View className="flex-row justify-between items-center">
              <Text className="text-base font-semibold text-stone-800">
                Total
              </Text>
              <Text className="text-xl font-bold text-stone-900 tabular-nums">
                {moneyPence(totalPence)}
              </Text>
            </View>
            <View className="flex-row justify-between items-center mt-3 pt-3 border-t border-stone-100">
              <Text className="text-sm text-stone-600">Payment</Text>
              <Text className="text-sm font-semibold text-stone-900 capitalize">
                {paymentLabel}
              </Text>
            </View>
          </View>

          <Text className="text-[11px] font-bold text-stone-600 uppercase tracking-wide mt-5 mb-2">
            Customer & delivery
          </Text>
          <View className="rounded-2xl border border-stone-200 bg-white px-4 py-3">
            <Text className="text-lg font-bold text-stone-900">
              {parsedCustomer?.name ?? "Customer"}
            </Text>
            {!!mobile && (
              <View className="flex-row items-center mt-2">
                <MaterialIcons name="phone" size={18} color="#78716c" />
                <Text className="text-[15px] text-stone-700 ml-2">
                  {mobile}
                </Text>
              </View>
            )}
            <View className="flex-row items-start mt-2">
              <MaterialIcons name="local-shipping" size={18} color="#78716c" />
              <Text className="text-[15px] text-stone-700 ml-2 flex-1">
                {methodLabel}
              </Text>
            </View>
            <View className="flex-row items-start mt-2">
              <MaterialIcons name="place" size={18} color="#78716c" />
              <Text className="text-[15px] text-stone-600 ml-2 flex-1 leading-5">
                {addressLine}
              </Text>
            </View>
          </View>

          {!order.accepted ? (
            <View className="mt-5 rounded-2xl border border-stone-200 bg-white px-4 py-4">
              <Text className="text-[11px] font-bold text-stone-600 uppercase tracking-wide mb-2">
                Ready time
              </Text>
              <View className="flex-row items-center justify-between">
                <Text className="text-2xl font-bold text-stone-900 tabular-nums">
                  {newHour}:{String(extraMinute).padStart(2, "0")} {amPm}
                </Text>
                <Pressable
                  hitSlop={12}
                  onPress={addExtraTime}
                  className="flex-row items-center rounded-xl px-4 py-2.5 bg-stone-900 active:opacity-90"
                  android_ripple={{ color: "rgba(255,255,255,0.1)" }}
                >
                  <Feather name="clock" size={16} color="white" />
                  <Text className="text-xs font-semibold text-white ml-2">
                    +{timeInterval} min
                  </Text>
                </Pressable>
              </View>
            </View>
          ) : null}

          <View className="mt-6">
            {!order.accepted ? (
              <Text className="text-xs text-stone-500 text-center mb-4 px-1 leading-5">
                Printing accepts the order and sends it to your kitchen printer.
              </Text>
            ) : null}

            <View
              className="rounded-2xl overflow-hidden border border-stone-200 bg-white"
              style={actionCardShadow.wrap}
            >
              <Pressable
                onPress={handlePrint}
                disabled={isPrinting}
                className={`w-full h-14 flex-row items-center justify-center px-4 active:opacity-95 ${
                  printDividerBelow ? "border-b border-stone-200" : ""
                } ${isPrinting ? "opacity-70" : ""}`}
                style={{ backgroundColor: theme.colorOrange }}
                android_ripple={{ color: "rgba(255,255,255,0.2)" }}
              >
                {isPrinting ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <>
                    <MaterialCommunityIcons
                      name="printer-pos"
                      size={22}
                      color="white"
                    />
                    <Text className="text-white font-bold text-[15px] ml-2">
                      {!order.accepted ? "Accept & print" : "Reprint ticket"}
                    </Text>
                  </>
                )}
              </Pressable>

              {showOnTheWay ? (
                <Pressable
                  disabled={isLoading}
                  onPress={() =>
                    notifyUserAboutOrder(
                      deliveryMethod.method
                        ? "ready-for-collection"
                        : "on-the-way",
                    )
                  }
                  className={`w-full h-14 flex-row items-center justify-center px-4 bg-stone-900 active:opacity-90 disabled:opacity-50 ${
                    onTheWayDividerBelow ? "border-b border-stone-200" : ""
                  }`}
                  android_ripple={{ color: "rgba(255,255,255,0.1)" }}
                >
                  {isLoading ? (
                    <ActivityIndicator color="#fff" />
                  ) : (
                    <Text
                      className="font-bold text-[15px] text-white text-center"
                      numberOfLines={1}
                    >
                      {deliveryMethod.method
                        ? "Ready for collection"
                        : "On the way"}
                    </Text>
                  )}
                </Pressable>
              ) : null}

              {showMarkDone ? (
                <Pressable
                  disabled={isLoading}
                  onPress={() => notifyUserAboutOrder("done")}
                  className="w-full h-14 flex-row items-center justify-center px-4 bg-emerald-600 active:opacity-90 disabled:opacity-50"
                  android_ripple={{ color: "rgba(255,255,255,0.15)" }}
                >
                  <Text className="font-bold text-[15px] text-white">
                    Mark as done
                  </Text>
                </Pressable>
              ) : null}
            </View>

            {order.accepted ? (
              <Pressable
                onPress={onSuccessfulPrint}
                className="mt-3 w-full h-14 rounded-2xl px-4 flex-row items-center justify-center border border-stone-300 bg-stone-50 active:bg-stone-100"
                android_ripple={{ color: "rgba(0,0,0,0.06)" }}
              >
                <Text className="text-stone-800 font-semibold text-[15px]">
                  Close
                </Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
