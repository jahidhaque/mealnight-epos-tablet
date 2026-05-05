/*
|----------------------------------------------------
| Weekly discount rates
|----------------------------------------------------
*/

import { View, Text, FlatList } from "react-native";
import TimeCard from "@/components/time-card";
import { useUserStore } from "@/store/userStore";

export default function Discount() {
  const store = useUserStore();
  const account = store.account?.[0];
  const discount_json = account?.discount_json ?? {};

  const discount = Object.keys(discount_json).map(
    (item) => discount_json[item],
  );

  return (
    <View className="flex-1 bg-stone-100">
      <View className="px-4 pt-3 pb-2">
        <Text className="text-sm text-stone-600 leading-5">
          Discount percentage applied by day. Tap a row to edit.
        </Text>
      </View>
      <View className="mx-4 mb-4 flex-1 rounded-2xl border border-stone-200 bg-white overflow-hidden min-h-[200px]">
        <FlatList
          data={discount}
          contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 8 }}
          keyExtractor={(_, index) => `disc-${index}`}
          renderItem={({ item, index }) => (
            <TimeCard
              item={`${Number(item * 100)} %`}
              index={index}
              source={"discount"}
            />
          )}
        />
      </View>
    </View>
  );
}
