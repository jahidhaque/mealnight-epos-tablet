// New order overlay — print / dismiss (sound handled by parent)

import React, { useMemo, useCallback } from "react";
import { Pressable, Text, View, ScrollView, Dimensions } from "react-native";
import { BlurView } from "expo-blur";
import { MaterialIcons } from "@expo/vector-icons";
import dayjs from "dayjs";

import { printOrderReceipt } from "@/services/printerService";
import { useUserStore } from "@/store/userStore";
import { updateOrderStatus } from "@/util/fetcher";
import { normalizeDelivery } from "@/util/normalizeDelivery";
import { theme } from "@/theme";

type AnyObj = Record<string, any>;

function safeParse<T = any>(s: unknown, fallback: T): T {
  if (typeof s !== "string") return (s as T) ?? fallback;
  try {
    return (JSON.parse(s) as T) ?? fallback;
  } catch {
    return fallback;
  }
}

function moneyFromPence(pence?: number | string) {
  const n = typeof pence === "string" ? Number(pence) : pence;
  if (n == null || Number.isNaN(n)) return "£0.00";
  return `£${(n / 100).toFixed(2)}`;
}

function formatLinePrice(price: string | number | undefined) {
  if (price == null) return "";
  if (typeof price === "number" || /^\d+(\.\d+)?$/.test(String(price))) {
    return `£${Number(price).toFixed(2)}`;
  }
  return String(price);
}

export default function NewOrderAlert({
  order,
  onClose,
  foodTime,
  onSuccessfulPrint,
}: {
  order: AnyObj;
  onClose: () => Promise<void> | void;
  foodTime?: string;
  onSuccessfulPrint?: () => void;
}) {
  const {
    order_id,
    kitchen,
    customer,
    delivery_method,
    delivery_time,
    price,
    cart,
    service_charge,
    payment_method,
  } = order || {};

  const parsedCustomer = useMemo(
    () =>
      safeParse<{ name?: string; email?: string; delivery?: any }>(
        customer,
        {},
      ),
    [customer],
  );
  const parsedMethod = useMemo(
    () => safeParse<{ method?: string; mobile?: string }>(delivery_method, {}),
    [delivery_method],
  );
  const parsedPayment = useMemo(
    () =>
      safeParse<{ amount?: string; payment_method?: string }>(
        payment_method,
        {},
      ),
    [payment_method],
  );
  const cartItems = useMemo(() => {
    const raw = cart ?? order?.data?.cart;
    const asArray = safeParse<
      { name: string; quantity?: number; price?: string | number }[]
    >(raw, []);
    if (Array.isArray(asArray) && asArray.length > 0) return asArray;
    const asObj = safeParse<{ items?: typeof asArray }>(raw, {});
    if (Array.isArray(asObj.items) && asObj.items.length > 0)
      return asObj.items;
    return [];
  }, [cart, order]);

  const total = moneyFromPence(price);
  const svc =
    typeof service_charge === "number" || typeof service_charge === "string"
      ? moneyFromPence(service_charge)
      : null;

  const methodLabel =
    parsedMethod?.method === "store_pickup"
      ? "Collection"
      : parsedMethod?.method === "home_delivery"
        ? "Delivery"
        : parsedMethod?.method || "—";

  const mobile =
    parsedMethod?.mobile ||
    order?.mobile ||
    (typeof parsedCustomer?.delivery === "string"
      ? safeParse<{ mobile?: string }>(parsedCustomer.delivery, {}).mobile
      : parsedCustomer?.delivery?.mobile) ||
    "—";

  const custName = parsedCustomer?.name || order?.customer_name || "Customer";

  const orderRef = useMemo(() => {
    if (order?.id != null && String(order.id).trim() !== "")
      return String(order.id);
    if (order_id != null && String(order_id).trim() !== "")
      return String(order_id);
    return "";
  }, [order?.id, order_id]);

  const subtitleParts = [kitchen, orderRef ? `#${orderRef}` : null].filter(
    Boolean,
  ) as string[];

  const handlePrint = useCallback(async () => {
    const store = useUserStore.getState();
    const token = store.token;
    const numberOfCopy = store.NoPrintCopy || 1;

    try {
      const parsedCart = JSON.parse(order.cart) as {
        name: string;
        price: string;
        quantity: number;
      }[];
      const items = parsedCart.map((it) => {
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
      const totalPennies =
        typeof pm?.amount === "string"
          ? Math.round(parseFloat(pm.amount) * 100)
          : (order.price ?? items.reduce((a, it) => a + it.totalPennies, 0));

      const parsedCust = JSON.parse(order.customer);

      const rawDelivery =
        typeof order.deliveryMethod === "string"
          ? JSON.parse(order.deliveryMethod)
          : (order.deliveryMethod ??
            (typeof order.delivery_method === "string"
              ? JSON.parse(order.delivery_method)
              : order.delivery_method) ??
            {});

      let mobilePrint = rawDelivery?.mobile;
      if (!mobilePrint && typeof parsedCust?.delivery === "string") {
        try {
          const d = JSON.parse(parsedCust.delivery);
          mobilePrint = d?.mobile ?? mobilePrint;
        } catch {
          /* ignore */
        }
      }

      const delivery = normalizeDelivery(
        { ...rawDelivery, mobile: mobilePrint },
        parsedCart,
      );

      const createdAtDisplay = dayjs(
        order.createdAt ?? order.created_at,
      ).format("DD-MM-YYYY hh:mm a");

      const deliveryTimeDisplay =
        typeof foodTime === "string" && foodTime.trim()
          ? foodTime
          : (order.deliveryTime || order.delivery_time || "").trim();

      const takeawayName: string =
        order.kitchen ||
        (typeof order.takeaway === "string" ? order.takeaway : "") ||
        "Kitchen";

      await printOrderReceipt(
        {
          takeawayName,
          orderId: order.id,
          createdAtDisplay,
          items,
          totalPennies,
          paid,
          customerName: parsedCust?.name,
          customerMobile: delivery.mobile,
          deliveryMethod: delivery,
          deliveryTime: deliveryTimeDisplay || null,
          kitchenNote:
            order.kitcheNote && order.kitcheNote !== "null"
              ? String(order.kitcheNote)
              : order.kitchen_note && order.kitchen_note !== "null"
                ? String(order.kitchen_note)
                : null,
        },
        { copies: numberOfCopy },
      );

      if (!order.accepted) {
        await updateOrderStatus(token, order.id, "accepted", true).catch(
          () => {},
        );
      }

      const done = onSuccessfulPrint || onClose;
      setTimeout(() => done?.(), 200);
    } catch (err) {
      const st = useUserStore.getState();
      st.issue = {
        message: `Failed to print order ${order.id}. ${order.takeaway}`,
        type: "error " + String(err),
        action: "report",
      };
    }
  }, [foodTime, onClose, onSuccessfulPrint, order]);

  const { height: winH, width: winW } = Dimensions.get("window");
  // RN: parent with only maxHeight + ScrollView flex:1 → scroll area height 0. Use fixed height.
  const cardHeight = Math.min(winH * 0.88, 720);
  const cardMaxWidth = Math.min(440, winW - 32);

  return (
    <BlurView intensity={40} tint="dark" className="flex-1">
      <View className="flex-1 justify-center px-4 py-5">
        <View
          className="self-center rounded-2xl border border-stone-200 bg-white overflow-hidden shadow-lg"
          style={{
            height: cardHeight,
            width: "100%",
            maxWidth: cardMaxWidth,
          }}
        >
          <ScrollView
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator
            style={{ flex: 1 }}
            contentContainerStyle={{
              paddingHorizontal: 20,
              paddingTop: 20,
              paddingBottom: 20,
            }}
          >
            <View
              className="self-start rounded-md px-2.5 py-1 border"
              style={{
                backgroundColor: `${theme.colorOrange}12`,
                borderColor: `${theme.colorOrange}40`,
              }}
            >
              <Text
                className="text-[11px] font-bold uppercase tracking-wider"
                style={{ color: theme.colorOrange }}
              >
                New order
              </Text>
            </View>

            <Text className="text-2xl font-bold text-stone-900 mt-3 leading-8">
              {orderRef ? `Order #${orderRef}` : "Order"}
            </Text>
            {subtitleParts.length > 0 && (
              <Text className="text-sm text-stone-500 mt-1" numberOfLines={2}>
                {subtitleParts.join(" · ")}
              </Text>
            )}

            <View className="mt-5 rounded-xl bg-stone-50 border border-stone-100 p-4">
              <Text className="text-xs font-semibold text-stone-500 uppercase tracking-wide">
                Customer
              </Text>
              <Text className="text-lg font-bold text-stone-900 mt-1">
                {custName}
              </Text>

              <View className="flex-row items-start mt-3">
                <MaterialIcons
                  name="local-shipping"
                  size={18}
                  color="#78716c"
                  style={{ marginTop: 1 }}
                />
                <Text className="text-sm text-stone-600 ml-2 flex-1">
                  {methodLabel}
                  {delivery_time ? ` · ${delivery_time}` : ""}
                </Text>
              </View>

              <View className="flex-row items-center mt-2">
                <MaterialIcons name="phone" size={18} color="#78716c" />
                <Text className="text-sm text-stone-600 ml-2">{mobile}</Text>
              </View>

              {!!parsedCustomer?.email && (
                <View className="flex-row items-start mt-2">
                  <MaterialIcons
                    name="email"
                    size={18}
                    color="#78716c"
                    style={{ marginTop: 1 }}
                  />
                  <Text
                    className="text-sm text-stone-600 ml-2 flex-1"
                    numberOfLines={2}
                  >
                    {parsedCustomer.email}
                  </Text>
                </View>
              )}
            </View>

            <Text className="text-xs font-semibold text-stone-500 uppercase tracking-wide mt-5 mb-2">
              Items
            </Text>
            <View className="rounded-xl border border-stone-100 overflow-hidden bg-white">
              {cartItems.length === 0 ? (
                <View className="p-4">
                  <Text className="text-sm text-stone-600">
                    No items parsed for this alert. Open the order from the
                    queue after printing, or check the payload shape for this
                    channel.
                  </Text>
                  <Text className="text-xs text-stone-400 mt-2">
                    id: {orderRef || "—"}
                  </Text>
                </View>
              ) : (
                cartItems.map((it, idx) => {
                  const priceStr = formatLinePrice(it.price);
                  const isLast = idx === cartItems.length - 1;
                  return (
                    <View
                      key={`${it.name}-${idx}`}
                      className={`flex-row items-start justify-between px-4 py-3 ${
                        !isLast ? "border-b border-stone-100" : ""
                      }`}
                    >
                      <Text className="flex-1 text-[15px] text-stone-800 pr-3 leading-5">
                        {it.quantity ? (
                          <Text className="font-semibold text-stone-900">
                            {it.quantity}×{" "}
                          </Text>
                        ) : null}
                        {it.name}
                      </Text>
                      {!!priceStr && (
                        <Text className="text-[15px] font-medium text-stone-700 tabular-nums">
                          {priceStr}
                        </Text>
                      )}
                    </View>
                  );
                })
              )}
            </View>

            <View className="mt-5 pt-4 border-t border-stone-200">
              <View className="flex-row items-center justify-between">
                <Text className="text-base font-semibold text-stone-800">
                  Total
                </Text>
                <Text className="text-lg font-bold text-stone-900 tabular-nums">
                  {total}
                </Text>
              </View>
              {svc && (
                <View className="flex-row items-center justify-between mt-2">
                  <Text className="text-sm text-stone-600">Service charge</Text>
                  <Text className="text-sm font-medium text-stone-800 tabular-nums">
                    {svc}
                  </Text>
                </View>
              )}
              {!!parsedPayment?.payment_method && (
                <View className="flex-row items-center mt-3">
                  <MaterialIcons name="payment" size={16} color="#78716c" />
                  <Text className="text-sm text-stone-600 ml-1.5 capitalize">
                    {parsedPayment.payment_method}
                  </Text>
                </View>
              )}
            </View>
          </ScrollView>

          {/* No Close — staff must print (accepts order + ticket); avoids accidental dismiss */}
          <View className="border-t border-stone-200 bg-stone-50 px-5 py-4">
            <Pressable
              onPress={handlePrint}
              android_ripple={{ color: "rgba(255,255,255,0.25)" }}
              className="w-full items-center justify-center rounded-xl py-4 active:opacity-95"
              style={{ backgroundColor: theme.colorOrange }}
            >
              <Text className="font-bold text-white text-base">
                Print order
              </Text>
              <Text className="text-white/90 text-xs mt-1 text-center px-2">
                Accepts order and prints to kitchen printer
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
    </BlurView>
  );
}
