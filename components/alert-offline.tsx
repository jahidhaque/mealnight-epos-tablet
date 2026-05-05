/*
|----------------------------------------------------
| setting up alert offline ui
|----------------------------------------------------
*/

import { View, Text } from "react-native";
import { Link } from "expo-router";

export default function AlertOffLine() {
  return (
    <View className={"p-3 my-5 flex justify-center items-start bg-red-400"}>
      <View className={"flex flex-row space-x-2.5 justify-center items-center"}>
        <Text className={"text-white font-semibold"}>
          You are currently offline
        </Text>
        <Link href="/settings" asChild>
          <Text className={"text-white font-bold text-lg underline"}>
            Go Online
          </Text>
        </Link>
      </View>
    </View>
  );
}
