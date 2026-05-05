/*
|----------------------------------------------------
| Cooking / prep times (collection & delivery)
|----------------------------------------------------
*/

import React, { useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  FlatList,
  Modal,
  Pressable,
  ActivityIndicator,
  ScrollView,
} from "react-native";
import { useUserStore } from "@/store/userStore";
import Feather from "@expo/vector-icons/Feather";
import { updateCookingTime } from "@/util/fetcher";
import { router } from "expo-router";
import { theme } from "@/theme";

export default function CookingTime() {
  const store = useUserStore();
  const acc = store.account?.[0];
  const collectionTime = acc?.cooking_minutes ?? 15;
  const deliveryTime = acc?.delivery_minutes ?? 15;

  const [newCollectionTime, setNewCollectionTime] = useState(collectionTime);
  const [newDeliveryTime, setNewDeliveryTime] = useState(deliveryTime);
  const [isDropdownVisible, setDropdownVisible] = useState(false);
  const [isDeliveryDropdownVisible, setDeliveryDropdownVisible] =
    useState(false);
  const [isLoading, setLoading] = useState(false);

  const collectionTimes = Array.from(
    { length: (60 - 15) / 5 + 1 },
    (_, i) => 15 + i * 5,
  );
  const deliveryTimes = Array.from(
    { length: (80 - 15) / 5 + 1 },
    (_, i) => 15 + i * 5,
  );

  const saveChange = async () => {
    if (!acc?.id || !store.token) return;
    setLoading(true);
    try {
      await updateCookingTime(
        newCollectionTime,
        newDeliveryTime,
        acc.id,
        store.token,
      );
      const updatedData = [...store.account];
      const row = updatedData[0] as {
        cooking_minutes: number;
        delivery_minutes: number;
      };
      row.cooking_minutes = newCollectionTime;
      row.delivery_minutes = newDeliveryTime;
      store.account = updatedData;
    } finally {
      setLoading(false);
      router.back();
    }
  };

  const pickerModal = (
    visible: boolean,
    onClose: () => void,
    data: number[],
    value: number,
    onSelect: (n: number) => void,
  ) => (
    <Modal visible={visible} transparent animationType="fade">
      <Pressable
        className="flex-1 bg-black/45 justify-center items-center px-6"
        onPress={onClose}
      >
        <Pressable
          onPress={(e) => e.stopPropagation()}
          className="bg-white rounded-2xl w-full max-w-sm overflow-hidden border border-stone-200"
        >
          <Text className="text-center font-bold text-stone-900 py-4 border-b border-stone-100">
            Minutes
          </Text>
          <FlatList
            data={data}
            style={{ maxHeight: 280 }}
            keyExtractor={(item) => item.toString()}
            renderItem={({ item }) => (
              <TouchableOpacity
                className={`py-3.5 px-4 border-b border-stone-100 ${
                  item === value ? "bg-orange-50" : ""
                }`}
                onPress={() => {
                  onSelect(item);
                  onClose();
                }}
              >
                <Text
                  className={`text-center text-base ${
                    item === value
                      ? "font-bold text-stone-900"
                      : "text-stone-700"
                  }`}
                >
                  {item} min
                </Text>
              </TouchableOpacity>
            )}
          />
        </Pressable>
      </Pressable>
    </Modal>
  );

  return (
    <>
      <ScrollView
        className="flex-1 bg-stone-100"
        contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View className="rounded-2xl border border-stone-200 bg-white p-4 mb-4">
          <Text className="text-xs font-semibold text-stone-500 uppercase tracking-wide">
            Collection
          </Text>
          <Text className="text-sm text-stone-600 mt-1 mb-3">
            Prep time shown for pickup orders.
          </Text>
          <TouchableOpacity
            className="border border-stone-200 rounded-xl px-4 py-3.5 flex-row justify-between items-center bg-stone-50"
            onPress={() => setDropdownVisible(true)}
          >
            <Text className="text-base font-semibold text-stone-900">
              {newCollectionTime} minutes
            </Text>
            <Feather name="chevron-down" size={20} color="#57534e" />
          </TouchableOpacity>
        </View>

        <View className="rounded-2xl border border-stone-200 bg-white p-4 mb-6">
          <Text className="text-xs font-semibold text-stone-500 uppercase tracking-wide">
            Delivery
          </Text>
          <Text className="text-sm text-stone-600 mt-1 mb-3">
            Prep time shown for delivery orders.
          </Text>
          <TouchableOpacity
            className="border border-stone-200 rounded-xl px-4 py-3.5 flex-row justify-between items-center bg-stone-50"
            onPress={() => setDeliveryDropdownVisible(true)}
          >
            <Text className="text-base font-semibold text-stone-900">
              {newDeliveryTime} minutes
            </Text>
            <Feather name="chevron-down" size={20} color="#57534e" />
          </TouchableOpacity>
        </View>

        <Pressable
          disabled={isLoading}
          onPress={saveChange}
          android_ripple={{ color: "rgba(255,255,255,0.2)" }}
          className="rounded-2xl py-4 items-center"
          style={{ backgroundColor: theme.colorOrange }}
        >
          {isLoading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text className="text-base font-bold text-white">Save</Text>
          )}
        </Pressable>
      </ScrollView>

      {pickerModal(
        isDropdownVisible,
        () => setDropdownVisible(false),
        collectionTimes,
        newCollectionTime,
        setNewCollectionTime,
      )}
      {pickerModal(
        isDeliveryDropdownVisible,
        () => setDeliveryDropdownVisible(false),
        deliveryTimes,
        newDeliveryTime,
        setNewDeliveryTime,
      )}
    </>
  );
}
