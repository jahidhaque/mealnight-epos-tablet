import { View, Text, Pressable, ScrollView } from "react-native";
import { useUserStore } from "@/store/userStore";
import { theme } from "@/theme";

const FONT_OPTIONS: ("default" | "medium" | "large")[] = [
  "default",
  "medium",
  "large",
];

export default function PrintStyle() {
  const store = useUserStore();
  const selectedCopy = store.NoPrintCopy;
  const selectedFontSize = store.printFontSize;

  return (
    <ScrollView
      className="flex-1 bg-stone-100"
      contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      <Text className="text-[11px] font-semibold text-stone-500 uppercase tracking-wide mb-2">
        Receipt copies
      </Text>
      <Text className="text-sm text-stone-600 mb-3">
        How many tickets print for each order (kitchen / customer).
      </Text>
      <View className="flex-row gap-3 mb-8">
        {[1, 2].map((n) => {
          const on = selectedCopy === n;
          return (
            <Pressable
              key={n}
              onPress={() => store.setNoPrintCopy(n)}
              android_ripple={{ color: "rgba(0,0,0,0.06)" }}
              className="flex-1 rounded-2xl border-2 bg-white py-5 items-center active:opacity-95"
              style={{
                borderColor: on ? theme.colorOrange : "#e7e5e4",
                backgroundColor: on ? `${theme.colorOrange}10` : "#fff",
              }}
            >
              <Text className="text-3xl font-extrabold text-stone-900">
                {n}
              </Text>
              <Text className="text-xs text-stone-500 mt-1 font-medium">
                {n === 1 ? "Single copy" : "Two copies"}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <Text className="text-[11px] font-semibold text-stone-500 uppercase tracking-wide mb-2">
        Font size
      </Text>
      <Text className="text-sm text-stone-600 mb-3">
        Text size on printed receipts.
      </Text>
      <View className="flex-row flex-wrap gap-2">
        {FONT_OPTIONS.map((opt) => {
          const on = selectedFontSize === opt;
          return (
            <Pressable
              key={opt}
              onPress={() => store.setPrintFontSize(opt)}
              android_ripple={{ color: "rgba(0,0,0,0.06)" }}
              className="rounded-xl border-2 px-5 py-3.5 active:opacity-95"
              style={{
                borderColor: on ? theme.colorOrange : "#e7e5e4",
                backgroundColor: on ? `${theme.colorOrange}10` : "#fff",
              }}
            >
              <Text className="font-semibold text-stone-900 capitalize">
                {opt}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </ScrollView>
  );
}
