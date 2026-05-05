/*
|----------------------------------------------------
| setting up menu card
|----------------------------------------------------
*/

import { listItemProps, menuProps } from "@/type/general";
import { View, Text, Pressable, FlatList } from "react-native";
import Entypo from "@expo/vector-icons/Entypo";
import { formatString } from "@/util/global";
import { useState } from "react";
import MenuItemCard from "@/components/menu-item-card";

export default function MenuCard({ menuSection }: menuProps) {
  const [hasExpanded, setExpand] = useState(false);

  return (
    <View
      className={"px-2 flex bg-slate-50 rounded mb-5 border border-gray-200"}
    >
      <View className={"flex flex-col"}>
        <View
          className={"w-full py-2 flex flex-row justify-between items-start"}
        >
          <Text
            className={
              "font-semibold text-slate-900 capitalize text-muted-foreground"
            }
          >
            {formatString(menuSection.name)}
          </Text>

          <View
            className={"flex flex-row justify-between items-center space-x-2.5"}
          >
            <Pressable
              className={"px-2 py-1 bg-slate-900 rounded-full"}
              hitSlop={30}
            >
              <Text className={"text-white text-xs font-semibold"}>Remove</Text>
            </Pressable>

            <Pressable
              className={"px-2 py-1 bg-slate-900 rounded-full"}
              hitSlop={30}
            >
              <Text className={"text-white text-xs font-semibold"}>
                Unavailable
              </Text>
            </Pressable>

            <Pressable
              hitSlop={40}
              onPress={() => setExpand(hasExpanded ? false : menuSection.name)}
            >
              <Entypo
                name={`${hasExpanded === menuSection.name ? "chevron-small-up" : "chevron-small-down"}`}
                size={20}
                color="black"
              />
            </Pressable>
          </View>
        </View>

        {hasExpanded && hasExpanded === menuSection.name ? (
          <View className={"w-full mt-2 bg-white shadow-2xl flex"}>
            <FlatList
              data={menuSection.lst}
              renderItem={({ item }: listItemProps) => (
                <MenuItemCard menuItem={item} section={menuSection.name} />
              )}
            />
          </View>
        ) : null}
      </View>
    </View>
  );
}
