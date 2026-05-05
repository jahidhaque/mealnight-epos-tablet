/*
|----------------------------------------------------
| ui for menu item option
|----------------------------------------------------
*/

import { View, Text, FlatList, Pressable } from "react-native";
import { optionProps } from "@/type/general";
import MenuOptionItem from "@/components/menu-option-item";

export default function MenuItemOptionCard({
  option,
}: {
  option: optionProps;
}) {
  const { item } = option;

  return (
    <View className="w-full flex justify-center items-start py-2 space-y-2.5 mb-2">
      <View className={"w-full flex flex-row justify-between items-start"}>
        <Text className="font-semibold text-sm text-slate-900 text-muted-foreground capitalize">
          {item.optionFor}
        </Text>
        <Pressable className="p-2" hitSlop={40}>
          <Text>X</Text>
        </Pressable>
      </View>
      <FlatList
        data={item.options}
        style={{ width: "100%" }}
        renderItem={(opt) => <MenuOptionItem singleOption={opt} />}
      />
    </View>
  );
}
