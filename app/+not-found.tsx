/*
|----------------------------------------------------
| setting up not found page
|----------------------------------------------------
*/

import { View, Text, SafeAreaView } from "react-native";
import { Stack } from "expo-router";

export default function NotFound() {
  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <SafeAreaView>
        <View
          className={
            "flex flex-col h-screen justify-center items-center w-full px-10"
          }
        >
          <Text className={"text-xl font-bold text-stone-950"}>
            404 - Resource Not Found
          </Text>
          <Text className={"text-stone-950 text-sm text-muted-foreground"}>
            The page you are looking for does not exist
          </Text>
        </View>
      </SafeAreaView>
    </>
  );
}
