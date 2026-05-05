/*
|----------------------------------------------------
| ui for menu item
|----------------------------------------------------
*/

import { listItemProps } from "@/type/general";
import {
  View,
  Text,
  Pressable,
  TextInput,
  KeyboardAvoidingView,
  TouchableWithoutFeedback,
  Keyboard,
  FlatList,
} from "react-native";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { useState, useRef, useEffect } from "react";
import MenuItemOptionCard from "@/components/menu-item-option-card";

export default function MenuItemCard({
  menuItem,
  section,
}: {
  menuItem: listItemProps;
  section: string;
}) {
  const initialMenuItem = useRef<listItemProps>(menuItem);
  const [editItem, setEditItem] = useState(null);
  const options = menuItem.option;

  const handleOnSave = () => {
    console.log("give");
  };

  console.log("edit item", editItem);

  console.log("section", section);

  return (
    <View className={"flex p-3"}>
      <View className={"flex flex-row w-full justify-between items-center"}>
        <Text className={"truncate w-[200px] font-bold capitalize"}>
          {menuItem.item}
        </Text>
        <View
          className={"flex flex-row space-x-1.5 justify-between items-center"}
        >
          <Text>&pound;{menuItem.price}</Text>
          <Pressable hitSlop={30} onPress={() => setEditItem(menuItem)}>
            <MaterialIcons name="edit" size={20} color="black" />
          </Pressable>
        </View>
      </View>

      {editItem && (
        <View className={"flex space-y-2.5 py-2 px-1 bg-slate-50 mt-3"}>
          <KeyboardAvoidingView
            className={`flex space-y-2.5 py-2 ${editItem.unavailable ? "hidden" : ""}`}
          >
            <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
              <TextInput
                onChangeText={(el) => {
                  setEditItem({
                    ...editItem,
                    item: el,
                  });
                  initialMenuItem.edited = el !== menuItem.item;
                }}
                className={
                  "w-full rounded border px-4 py-2 border-neutral-300 h-12"
                }
                defaultValue={menuItem.item}
                placeholder={menuItem.item}
              />
            </TouchableWithoutFeedback>
            <TextInput
              onChangeText={(el) => {
                setEditItem({
                  ...editItem,
                  price: el,
                });
                initialMenuItem.edited = el !== menuItem.price;
              }}
              className={
                "w-full rounded border px-4 py-2 border-neutral-300 h-12"
              }
              defaultValue={menuItem.price}
              placeholder={menuItem.price}
            />
            {menuItem.option ? (
              <View className={"w-full my-2 flex justify-center items-start"}>
                <FlatList
                  data={options}
                  style={{
                    paddingVertical: 5,
                    width: "100%",
                  }}
                  renderItem={(option) => (
                    <MenuItemOptionCard option={option} />
                  )}
                />
              </View>
            ) : null}
          </KeyboardAvoidingView>

          <View
            className={"mt-2 w-full flex flex-row justify-between items-center"}
          >
            <Pressable
              onPress={() => {
                setEditItem({
                  ...editItem,
                  ["unavailable"]: true,
                });
              }}
              className={
                "bg-black h-10 py-1 px-4 items-center justify-center rounded"
              }
            >
              <Text
                className={
                  "text-white text-xs font-semibold text-muted-foreground"
                }
              >
                {editItem.unavailable ? "Available" : "Unavailable"}
              </Text>
            </Pressable>

            <Pressable
              onPress={handleOnSave}
              className={`${initialMenuItem.edited ? "bg-black" : "bg-gray-500"} h-10 py-1 px-4 items-center justify-center rounded`}
            >
              <Text
                disabled={initialMenuItem.edited}
                className={
                  "text-white text-xs font-semibold text-muted-foreground"
                }
              >
                Save
              </Text>
            </Pressable>
          </View>
        </View>
      )}
    </View>
  );
}
