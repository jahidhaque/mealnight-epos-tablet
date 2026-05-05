/*
|----------------------------------------------------
| setup seperator the
|----------------------------------------------------
*/

import { View } from "react-native";

export default function Separator({
  alignment,
}: {
  alignment: "horizontal" | "vertical";
}) {
  if (alignment === "horizontal") {
    return <View className={"w-full border-t border-gray-300"} />;
  }

  return <View className={"w-1 h-full bg-gray-300"}></View>;
}
