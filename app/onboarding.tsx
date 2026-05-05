import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Keyboard,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  TouchableWithoutFeedback,
  View,
} from "react-native";
import { useState } from "react";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { useUserStore } from "@/store/userStore";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import uuid from "react-native-uuid";
import { config } from "@/config";
import { theme } from "@/theme";

export default function OnboardingScreen() {
  const store = useUserStore();
  const [step, setStep] = useState<"login" | "twoFactor">("login");
  const [id, setID] = useState("");
  const [alias, setAlias] = useState("");
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [isLoading, setLoading] = useState(false);

  const handleSignIn = async () => {
    const trimmedId = id.trim();
    const trimmedAlias = alias.trim();
    const trimmedPassword = password.trim();

    if (!trimmedId || !trimmedAlias || !trimmedPassword) {
      setErrorMsg("Enter your ID, alias and passcode to continue.");
      return;
    }

    setLoading(true);
    setErrorMsg("");

    try {
      const request = await fetch(`${config.API}/v2/auth/sign-in`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          accept: "application/json",
        },
        body: JSON.stringify({
          id: trimmedId,
          password: trimmedPassword,
          alias: trimmedAlias,
          type: "kitchen",
        }),
      });

      const response = await request.json();
      const data = response?.data;

      if (!request.ok || response?.status !== true || !data?.token) {
        setErrorMsg(
          response?.message ??
            "We could not sign you in. Check your details and try again.",
        );
        return;
      }

      store.setLoginChallenge({
        token: data.token,
        user: {
          ...(data.user ?? {}),
          id: data.user?.id ?? trimmedId,
          alias: data.user?.alias ?? trimmedAlias,
        },
        password: trimmedPassword,
        account: data.account ?? null,
        menu: data.menu ?? null,
        rabbitmq: data.rabbitmq ?? null,
        uuid: String(uuid.v4()),
      });

      setOtp("");
      setStep("twoFactor");
    } catch (err: unknown) {
      setErrorMsg(
        `Something went wrong while signing in. ${
          err instanceof Error ? err.message : "Please try again."
        }`,
      );
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = () => {
    if (otp.trim().length < 4) {
      setErrorMsg("Enter the OTP code sent to this account.");
      return;
    }

    store.completeTwoFactor();
    router.replace("/dashboard");
  };

  const goBackToLogin = () => {
    store.resetAuth();
    setOtp("");
    setErrorMsg("");
    setStep("login");
  };

  return (
    <SafeAreaView className="flex-1 bg-stone-950">
      <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
        <KeyboardAvoidingView
          className="flex-1"
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <ScrollView
            className="flex-1"
            contentContainerStyle={{
              flexGrow: 1,
              justifyContent: "center",
              padding: 24,
            }}
            keyboardShouldPersistTaps="handled"
          >
            <View className="self-center w-full max-w-xl">
              <View className="mb-8">
                <View
                  className="w-14 h-14 rounded-2xl items-center justify-center mb-5"
                  style={{ backgroundColor: theme.colorOrange }}
                >
                  <MaterialIcons name="tablet-android" size={30} color="#fff" />
                </View>
                <Text className="text-white text-4xl font-extrabold tracking-tight">
                  Meal Night
                </Text>
                <Text className="text-stone-300 text-lg font-semibold mt-1">
                  EPOS Tablet
                </Text>
                <Text className="text-stone-400 text-sm mt-4 leading-6 max-w-md">
                  Sign in with your takeaway tablet details. We will verify this
                  device before opening the dashboard.
                </Text>
              </View>

              <View className="rounded-3xl bg-white p-6 border border-stone-200 shadow-lg">
                {step === "login" ? (
                  <>
                    <Text className="text-2xl font-bold text-stone-950">
                      Sign in
                    </Text>
                    <Text className="text-sm text-stone-500 mt-1 mb-6">
                      Use the mobile ID, alias and passcode assigned to this
                      tablet.
                    </Text>

                    <View className="gap-4">
                      <View>
                        <Text className="text-xs font-bold text-stone-500 uppercase tracking-wide mb-2">
                          Mobile ID
                        </Text>
                        <TextInput
                          value={id}
                          onChangeText={setID}
                          keyboardType="phone-pad"
                          autoCapitalize="none"
                          autoCorrect={false}
                          placeholder="07000000000"
                          placeholderTextColor="#a8a29e"
                          className="h-14 rounded-2xl border border-stone-200 bg-stone-50 px-4 text-base text-stone-950"
                        />
                      </View>

                      <View>
                        <Text className="text-xs font-bold text-stone-500 uppercase tracking-wide mb-2">
                          Tablet alias
                        </Text>
                        <TextInput
                          value={alias}
                          onChangeText={setAlias}
                          autoCapitalize="none"
                          autoCorrect={false}
                          placeholder="t-10"
                          placeholderTextColor="#a8a29e"
                          className="h-14 rounded-2xl border border-stone-200 bg-stone-50 px-4 text-base text-stone-950"
                        />
                      </View>

                      <View>
                        <Text className="text-xs font-bold text-stone-500 uppercase tracking-wide mb-2">
                          Passcode
                        </Text>
                        <TextInput
                          value={password}
                          onChangeText={setPassword}
                          secureTextEntry
                          keyboardType="number-pad"
                          placeholder="Enter passcode"
                          placeholderTextColor="#a8a29e"
                          className="h-14 rounded-2xl border border-stone-200 bg-stone-50 px-4 text-base text-stone-950"
                        />
                      </View>
                    </View>

                    <Pressable
                      onPress={handleSignIn}
                      disabled={isLoading}
                      className={`mt-6 h-14 rounded-2xl items-center justify-center ${
                        isLoading ? "opacity-70" : "active:opacity-90"
                      }`}
                      style={{ backgroundColor: theme.colorOrange }}
                    >
                      {isLoading ? (
                        <ActivityIndicator color="#fff" />
                      ) : (
                        <Text className="text-white text-base font-bold">
                          Continue
                        </Text>
                      )}
                    </Pressable>
                  </>
                ) : (
                  <>
                    <Pressable
                      onPress={goBackToLogin}
                      className="self-start flex-row items-center mb-5 active:opacity-70"
                    >
                      <MaterialIcons
                        name="arrow-back"
                        size={18}
                        color="#57534e"
                      />
                      <Text className="text-stone-600 text-sm font-semibold ml-1">
                        Back to sign in
                      </Text>
                    </Pressable>

                    <View
                      className="w-12 h-12 rounded-2xl items-center justify-center mb-5"
                      style={{ backgroundColor: `${theme.colorOrange}18` }}
                    >
                      <MaterialIcons
                        name="verified-user"
                        size={26}
                        color={theme.colorOrange}
                      />
                    </View>

                    <Text className="text-2xl font-bold text-stone-950">
                      Verify this tablet
                    </Text>
                    <Text className="text-sm text-stone-500 mt-1 mb-6 leading-5">
                      Enter the one-time code sent after sign in. The dashboard
                      will unlock after this step.
                    </Text>

                    <Text className="text-xs font-bold text-stone-500 uppercase tracking-wide mb-2">
                      OTP code
                    </Text>
                    <TextInput
                      value={otp}
                      onChangeText={setOtp}
                      keyboardType="number-pad"
                      maxLength={8}
                      placeholder="000000"
                      placeholderTextColor="#a8a29e"
                      className="h-16 rounded-2xl border border-stone-200 bg-stone-50 px-4 text-center text-2xl tracking-[8px] font-bold text-stone-950"
                    />

                    <Pressable
                      onPress={handleVerifyOtp}
                      className="mt-6 h-14 rounded-2xl items-center justify-center active:opacity-90"
                      style={{ backgroundColor: theme.colorOrange }}
                    >
                      <Text className="text-white text-base font-bold">
                        Verify and open dashboard
                      </Text>
                    </Pressable>
                  </>
                )}

                {!!errorMsg && (
                  <View className="mt-5 rounded-2xl border border-red-200 bg-red-50 p-4 flex-row items-start">
                    <MaterialIcons
                      name="error-outline"
                      size={20}
                      color="#b91c1c"
                    />
                    <Text className="flex-1 text-sm text-red-800 ml-2 leading-5">
                      {errorMsg}
                    </Text>
                  </View>
                )}
              </View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </TouchableWithoutFeedback>
    </SafeAreaView>
  );
}
