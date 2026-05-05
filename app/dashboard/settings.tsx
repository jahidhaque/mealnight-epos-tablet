import { useState, useLayoutEffect } from "react";
import {
  View,
  Text,
  Pressable,
  ActivityIndicator,
  ScrollView,
  Modal,
  TextInput,
} from "react-native";
import { Link } from "expo-router";
import { useNavigation } from "@react-navigation/native";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { useUserStore } from "@/store/userStore";
import { toggleOnlineStatus } from "@/util/fetcher";

type SettingsRow = {
  href:
    | "/dashboard/print-style"
    | "/dashboard/delivery"
    | "/dashboard/cooking-time"
    | "/dashboard/opening-time"
    | "/dashboard/discount";
  label: string;
  description: string;
  icon: keyof typeof MaterialIcons.glyphMap;
};

const SETTINGS_ROWS: SettingsRow[] = [
  {
    href: "/dashboard/print-style",
    label: "Print",
    description: "Ticket copies and text size",
    icon: "print",
  },
  {
    href: "/dashboard/delivery",
    label: "Delivery",
    description: "Hours, charges, on/off",
    icon: "local-shipping",
  },
  {
    href: "/dashboard/cooking-time",
    label: "Cooking time",
    description: "Collection & delivery prep minutes",
    icon: "timer",
  },
  {
    href: "/dashboard/opening-time",
    label: "Opening hours",
    description: "Weekly timetable",
    icon: "schedule",
  },
  {
    href: "/dashboard/discount",
    label: "Discount",
    description: "Weekly discount rates",
    icon: "local-offer",
  },
];

export default function Settings() {
  const navigation = useNavigation();

  // Kill any parent stack header that picks up the tab route name ("Settings").
  useLayoutEffect(() => {
    const hide = { headerShown: false as const, title: "", header: () => null };
    type Nav = {
      setOptions: (o: typeof hide) => void;
      getParent?: () => Nav | undefined;
    };
    let nav = navigation as unknown as Nav;
    for (let i = 0; i < 6 && nav; i += 1) {
      nav.setOptions(hide);
      nav = nav.getParent?.() as Nav | undefined;
    }
  }, [navigation]);

  const store = useUserStore();
  const token = store.token;
  const account = store.account?.[0];
  const is_operational = account?.is_operational;
  const id = account?.id as number | undefined;

  const [isLoading, setLoading] = useState(false);
  const [offlinePasscodeOpen, setOfflinePasscodeOpen] = useState(false);

  const handleOffLineToggle = async () => {
    if (token == null || id == null) return;
    setLoading(true);
    try {
      const updateData = await toggleOnlineStatus(token, id, !is_operational);
      store.account = updateData.data;
    } finally {
      setLoading(false);
    }
  };

  const onPressOnlineStatus = () => {
    if (token == null || id == null || isLoading) return;
    if (is_operational) {
      setOfflinePasscodeOpen(true);
      return;
    }
    void handleOffLineToggle();
  };

  const tryOfflineWithPasscode = (text: string) => {
    if (text === store.user?.password) {
      setOfflinePasscodeOpen(false);
      void handleOffLineToggle();
    }
  };

  return (
    <>
      <ScrollView
        className="flex-1 bg-stone-100"
        contentContainerStyle={{ paddingBottom: 28 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View className="px-4 pt-1 pb-3">
          <Text className="text-2xl font-bold text-stone-900">Settings</Text>
          <Text className="text-sm text-stone-500 mt-0.5">
            Configure this tablet and your takeaway
          </Text>
        </View>

        <View className="mx-4 rounded-2xl border border-stone-200 bg-white overflow-hidden">
          {SETTINGS_ROWS.map((row, index) => (
            <Link key={row.href} href={row.href} asChild>
              <Pressable
                android_ripple={{ color: "rgba(0,0,0,0.06)" }}
                className={`flex-row items-center px-4 py-3.5 active:bg-stone-50 ${
                  index > 0 ? "border-t border-stone-100" : ""
                }`}
              >
                <View className="w-10 h-10 rounded-xl bg-stone-100 items-center justify-center mr-3">
                  <MaterialIcons name={row.icon} size={20} color="#44403c" />
                </View>
                <View className="flex-1 min-w-0 pr-2">
                  <Text className="text-base font-semibold text-stone-900">
                    {row.label}
                  </Text>
                  <Text
                    className="text-xs text-stone-500 mt-0.5"
                    numberOfLines={2}
                  >
                    {row.description}
                  </Text>
                </View>
                <MaterialIcons name="chevron-right" size={22} color="#a8a29e" />
              </Pressable>
            </Link>
          ))}
        </View>

        <View className="mx-4 mt-6">
          <Text className="text-[11px] font-semibold text-stone-500 uppercase tracking-wide mb-2 px-0.5">
            Online status
          </Text>
          <Pressable
            disabled={isLoading || id == null}
            onPress={onPressOnlineStatus}
            android_ripple={{ color: "rgba(255,255,255,0.2)" }}
            className={`rounded-2xl py-4 px-4 items-center justify-center ${
              is_operational ? "bg-red-600" : "bg-emerald-600"
            } ${isLoading || id == null ? "opacity-60" : ""}`}
          >
            {isLoading ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <>
                <Text className="text-white font-bold text-base">
                  {is_operational ? "Go offline" : "Go online"}
                </Text>
                <Text className="text-white/85 text-xs mt-1 text-center">
                  {is_operational
                    ? "Stop accepting new orders on MealNight"
                    : "Start accepting orders again"}
                </Text>
              </>
            )}
          </Pressable>
        </View>

        <View className="h-6" />
      </ScrollView>

      <Modal
        visible={offlinePasscodeOpen}
        transparent
        animationType="slide"
        statusBarTranslucent
        onRequestClose={() => setOfflinePasscodeOpen(false)}
      >
        <View className="flex-1 justify-center items-center px-10 bg-black/50">
          <View className="w-full max-w-md rounded-2xl bg-white p-6 border border-stone-200">
            <Text className="text-base font-semibold text-stone-900 text-center">
              Enter your passcode to go offline
            </Text>
            <Text className="text-xs text-stone-500 text-center mt-2">
              Same passcode as logout on your profile.
            </Text>
            <TextInput
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
              onChangeText={tryOfflineWithPasscode}
              className="mt-4 w-full border border-stone-300 rounded-xl px-3 py-3 text-stone-900"
              placeholder="Passcode"
              placeholderTextColor="#a8a29e"
            />
            <Pressable
              onPress={() => setOfflinePasscodeOpen(false)}
              className="mt-5 w-full py-3.5 rounded-xl bg-stone-900 items-center active:opacity-90"
            >
              <Text className="text-sm font-semibold text-white">Cancel</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </>
  );
}
