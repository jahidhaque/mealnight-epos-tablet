import { useState, useLayoutEffect } from "react";
import {
  View,
  Text,
  Image,
  ScrollView,
  Modal,
  TextInput,
  Pressable,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { useUserStore } from "@/store/userStore";
import { router } from "expo-router";
import { theme } from "@/theme";

function InfoBlock({
  icon,
  label,
  value,
}: {
  icon: keyof typeof MaterialIcons.glyphMap;
  label: string;
  value: string;
}) {
  return (
    <View className="flex-row items-start py-3.5 border-b border-stone-100 last:border-b-0">
      <View className="w-10 h-10 rounded-xl bg-stone-100 items-center justify-center mr-3 mt-0.5">
        <MaterialIcons name={icon} size={20} color="#44403c" />
      </View>
      <View className="flex-1 min-w-0">
        <Text className="text-[11px] font-semibold text-stone-500 uppercase tracking-wide">
          {label}
        </Text>
        <Text className="text-[15px] font-medium text-stone-900 mt-1 leading-5">
          {value}
        </Text>
      </View>
    </View>
  );
}

export default function Profile() {
  const navigation = useNavigation();
  const store = useUserStore();
  const account = store.account?.[0] as Record<string, unknown> | undefined;
  const alias = (account?.alias as string) ?? store.user?.alias ?? "";
  const name =
    (account?.name as string) ||
    (alias ? String(alias).replace(/_/g, " ") : "Takeaway");

  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);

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

  const profileImageSource = alias
    ? `https://mealnight-assets.s3.eu-west-1.amazonaws.com/takeaways/${alias}/profile.png`
    : "";

  const onLogOut = () => {
    store.menu = null;
    store.account = null;
    store.user = {
      id: null,
      alias: null,
      password: null,
    };
    store.uuid = null;
    store.token = null;
    store.setAuth();
    router.replace("/onboarding");
  };

  const tryPasscodeLogout = (text: string) => {
    if (text === store.user?.password) {
      setLogoutModalOpen(false);
      onLogOut();
    }
  };

  const addressLine = [account?.address_street, account?.address_postcode]
    .filter(Boolean)
    .join(", ");
  const kitchenLine = [account?.speciality, account?.kitchen_type]
    .filter(Boolean)
    .join(" · ");

  return (
    <>
      <ScrollView
        className="flex-1 bg-stone-100"
        contentContainerStyle={{ paddingBottom: 32 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View className="px-4 pt-1 pb-3">
          <Text className="text-2xl font-bold text-stone-900">Profile</Text>
          <Text className="text-sm text-stone-500 mt-0.5">
            Your takeaway and tablet identity
          </Text>
        </View>

        <View className="mx-4 rounded-2xl border border-stone-200 bg-white p-5 items-center mb-4">
          {!avatarFailed && profileImageSource ? (
            <Image
              source={{ uri: profileImageSource }}
              onError={() => setAvatarFailed(true)}
              className="w-20 h-20 rounded-2xl border-2 border-stone-100"
              style={{ width: 80, height: 80, borderRadius: 16 }}
            />
          ) : (
            <View
              className="w-20 h-20 rounded-2xl items-center justify-center border-2 border-stone-100"
              style={{ backgroundColor: `${theme.colorOrange}18` }}
            >
              <MaterialIcons
                name="storefront"
                size={36}
                color={theme.colorOrange}
              />
            </View>
          )}
          <Text
            className="text-lg font-bold text-stone-900 mt-3 text-center"
            numberOfLines={2}
          >
            {name}
          </Text>
          {!!alias && (
            <Text className="text-xs text-stone-500 mt-1 font-medium">
              {alias}
            </Text>
          )}
        </View>

        <View className="mx-4 rounded-2xl border border-stone-200 bg-white px-4 mb-4">
          <InfoBlock
            icon="location-on"
            label="Address"
            value={addressLine || "—"}
          />
          <InfoBlock
            icon="restaurant"
            label="Kitchen"
            value={kitchenLine || "—"}
          />
          <InfoBlock icon="payments" label="Payments" value="Cash, Card" />
          <InfoBlock
            icon="local-shipping"
            label="Delivery offered"
            value={account?.is_delivering ? "Yes" : "No"}
          />
        </View>

        <View className="mx-4">
          <Text className="text-[11px] font-semibold text-stone-500 uppercase tracking-wide mb-2 px-0.5">
            Session
          </Text>
          <Pressable
            onPress={() => setLogoutModalOpen(true)}
            android_ripple={{ color: "rgba(255,255,255,0.2)" }}
            className="rounded-2xl bg-red-600 py-4 px-4 items-center active:opacity-95"
          >
            <Text className="text-white font-bold text-base">Log out</Text>
            <Text className="text-white/85 text-xs mt-1 text-center px-2">
              Clears this tablet and returns to sign-in
            </Text>
          </Pressable>
        </View>
      </ScrollView>

      <Modal
        visible={logoutModalOpen}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setLogoutModalOpen(false)}
      >
        <View className="flex-1 justify-center items-center px-6 bg-black/50">
          <View className="w-full max-w-md rounded-2xl bg-white p-6 border border-stone-200">
            <Text className="text-base font-semibold text-stone-900 text-center">
              Enter your passcode to log out
            </Text>
            <Text className="text-xs text-stone-500 text-center mt-2">
              You will need to sign in again on this device.
            </Text>
            <TextInput
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
              onChangeText={tryPasscodeLogout}
              className="mt-4 w-full border border-stone-300 rounded-xl px-3 py-3 text-stone-900"
              placeholder="Passcode"
              placeholderTextColor="#a8a29e"
            />
            <Pressable
              onPress={() => setLogoutModalOpen(false)}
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
