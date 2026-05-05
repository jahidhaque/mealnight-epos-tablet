/*
|----------------------------------------------------
| Order line items (qty, name, price)
|----------------------------------------------------
*/

import { View, Text } from "react-native";

export type CartLine = {
  name: string;
  quantity?: number;
  price?: string | number;
};

function formatLinePrice(price: string | number | undefined) {
  if (price == null) return "—";
  if (typeof price === "number" || /^\d+(\.\d+)?$/.test(String(price))) {
    return `£${Number(price).toFixed(2)}`;
  }
  return String(price);
}

export default function Cart({ cart }: { cart: CartLine[] }) {
  return (
    <View className="rounded-xl border border-stone-200 bg-white overflow-hidden">
      {cart.map((item, index) => {
        const isLast = index === cart.length - 1;
        return (
          <View
            key={`${item.name}-${index}`}
            className={`flex-row items-start justify-between px-4 py-3.5 ${
              !isLast ? "border-b border-stone-100" : ""
            }`}
          >
            <Text className="flex-1 text-[15px] text-stone-800 pr-3 leading-5">
              <Text className="font-bold text-stone-900">
                {item.quantity}×{" "}
              </Text>
              {item.name}
            </Text>
            <Text className="text-[15px] font-semibold text-stone-900 tabular-nums">
              {formatLinePrice(item.price)}
            </Text>
          </View>
        );
      })}
    </View>
  );
}
