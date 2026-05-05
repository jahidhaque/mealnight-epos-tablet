/*
|----------------------------------------------------
| root layout
|----------------------------------------------------
*/

import { Stack } from "expo-router";
import dayjs from "dayjs";

dayjs.locale("en-GB");

export default function RootLayout() {
  return (
    <Stack
      screenOptions={{
        headerShadowVisible: false,
        headerStyle: { backgroundColor: "#fafaf9" },
        headerTitleStyle: {
          fontSize: 17,
          fontWeight: "600",
          color: "#1c1917",
        },
        headerTintColor: "#1c1917",
        headerBackTitle: "",
        contentStyle: { backgroundColor: "#f5f5f4" },
      }}
    >
      <Stack.Screen
        name={"onboarding"}
        options={{
          headerShown: false,
          animation: "fade",
        }}
      />
      <Stack.Screen
        name={"dashboard"}
        options={{
          headerShown: false,
          header: () => null,
          title: "",
          animation: "fade",
        }}
      />
    </Stack>
  );
}
