/*
|----------------------------------------------------
| Opening hours (weekly timetable)
|----------------------------------------------------
*/

import { View, Text, FlatList } from "react-native";
import TimeCard from "@/components/time-card";
import { useUserStore } from "@/store/userStore";

export default function OpeningTime() {
  const store = useUserStore();
  const account = store.account?.[0];
  const timetable_json = account?.timetable_json ?? {};

  const timeTable = Object.keys(timetable_json).map(
    (item) => timetable_json[item],
  );

  return (
    <View className="flex-1 bg-stone-100">
      <View className="px-4 pt-3 pb-2">
        <Text className="text-sm text-stone-600 leading-5">
          Tap a day to adjust opening and closing times.
        </Text>
      </View>
      <View className="mx-4 mb-4 flex-1 rounded-2xl border border-stone-200 bg-white overflow-hidden min-h-[200px]">
        <FlatList
          data={timeTable}
          contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 8 }}
          keyExtractor={(_, index) => `day-${index}`}
          renderItem={({ item, index }) => (
            <TimeCard item={item} index={index} source={"timetable"} />
          )}
        />
      </View>
    </View>
  );
}
