import {
  KeyboardAvoidingView,
  Text,
  TextInput,
  TouchableOpacity,
  TouchableWithoutFeedback,
  Keyboard,
  ActivityIndicator,
  View,
} from "react-native";
import { useState } from "react";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { useUserStore } from "@/store/userStore";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import uuid from "react-native-uuid";
import { currentUser } from "@/util/global";
import { config } from "@/config";

export default function OnboardingScreen() {
  const store = useUserStore();
  const [id, setID] = useState("");
  const [alias, setAlias] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [isLoading, setLoading] = useState(false);
  const uuId = uuid.v4();

  const getKitchenDetails = async (id: number, token: string) => {
    const request = await fetch(`${config.API}/v2/takeaway/${id}`, {
      headers: {
        Authorization: `Bearer ${token}`,
        accept: "application/json",
        source_domain: "public",
      },
    });

    const response = await request.json();
    const account = response.data.account;

    const menu = response.data.menu;
    store.account = account;
    store.menu = menu;
    store.uuid = `${uuId}`;
    store.setAuth();
    router.replace("/dashboard");
  };

  const handleSingIn = async () => {
    setLoading(true);

    try {
      const loginUrl = `https://api.mealnight.com/auth/kitchenpad-login`;
      const request = await fetch(loginUrl, {
        method: "post",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          id,
          password,
          alias,
          source: "kitpad",
        }),
      });

      const response = await request.json();
      const { content } = response;
      const { isBoom } = content;

      if (request.status === 200) {
        store.token = content;
        store.user = {
          id,
          alias,
          password,
        };

        const user = currentUser(response.content);
        await getKitchenDetails(user.takeawayId, user.token);
      } else {
        setError(true);
        setErrorMsg(
          isBoom
            ? "Failed to login, Please checkout your details"
            : "Our authentication server is not working at the moment, Please try again later.",
        );
      }
      setLoading(false);
    } catch (err) {
      setLoading(false);
      setError(true);
      setErrorMsg(
        "Something went wrong. We are checking. Please try again later" +
          err.toString(),
      );
    }
  };

  return (
    <SafeAreaView
      className={"flex justify-start items-start h-full bg-orange-600"}
    >
      <View
        className={
          "w-full min-h-fit flex justify-start items-center py-5 px-10"
        }
      >
        <KeyboardAvoidingView className={"w-full grid grid-cols-1"}>
          <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
            <View className={"w-full flex space-y-2.5"}>
              <Text>ID</Text>
              <TextInput
                onChangeText={setID}
                placeholder={"Enter your ID"}
                className={
                  "w-full rounded-full bg-white border px-4 py-2 border-neutral-300 h-12"
                }
              />
            </View>
          </TouchableWithoutFeedback>

          <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
            <View className={"w-full flex space-y-2.5 mt-3"}>
              <Text>Alias</Text>
              <TextInput
                onChangeText={setAlias}
                placeholder={"Enter your Alias"}
                className={
                  "w-full rounded-full bg-white border px-4 py-2 border-neutral-300 h-12"
                }
              />
            </View>
          </TouchableWithoutFeedback>

          <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
            <View className={"w-full flex space-y-2.5 mt-3"}>
              <Text>Password</Text>
              <TextInput
                onChangeText={setPassword}
                secureTextEntry={true}
                placeholder={"Enter your password"}
                className={
                  "w-full rounded-full bg-white border px-4 py-2 border-neutral-300 h-12"
                }
              />
            </View>
          </TouchableWithoutFeedback>

          <TouchableOpacity
            onPress={handleSingIn}
            className={
              "mt-10 w-full bg-slate-900 h-12 flex justify-center items-center rounded-full"
            }
          >
            {isLoading ? (
              <ActivityIndicator className={"text-white"} />
            ) : (
              <Text className={"text-white font-semibold text-sm"}>
                Sign in
              </Text>
            )}
          </TouchableOpacity>
        </KeyboardAvoidingView>

        {error && (
          <View className="mt-6 w-full bg-rose-50 p-6">
            <View className="flex flex-row items-center justify-between">
              <Text className="text-sm font-bold text-rose-500">
                Ops! try again
              </Text>
              <TouchableOpacity onPress={() => setError(false)}>
                <MaterialIcons name="close" size={24} color="#35605a" />
              </TouchableOpacity>
            </View>
            <View className="flex flex-row items-center justify-between">
              <View>
                <Text className="text-rose-500">{errorMsg}</Text>
              </View>
            </View>
          </View>
        )}
      </View>
    </SafeAreaView>
  );
}
