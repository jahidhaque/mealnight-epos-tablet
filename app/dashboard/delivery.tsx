/*
|----------------------------------------------------
| Delivery: status, timetable, charges
|----------------------------------------------------
*/

import { useState, useEffect, useMemo } from "react";
import {
  View,
  Text,
  ScrollView,
  ActivityIndicator,
  Pressable,
} from "react-native";
import { useUserStore } from "@/store/userStore";
import TimeCard from "@/components/time-card";
import { toggleDeliveryStatus } from "@/util/fetcher";
import DeliveryChargeCard from "@/components/delivery-charge-card";

export default function DeliveryModal() {
  const store = useUserStore();
  const token = store.token || "";
  const account = store.account?.[0];

  const id = account?.id as number | undefined;
  const deliveryCharge = useMemo(
    () => account?.delivery_mileage_cost_json ?? {},
    [account?.delivery_mileage_cost_json],
  );
  const deliveryTimetable = useMemo(
    () => account?.delivery_timetable_json ?? {},
    [account?.delivery_timetable_json],
  );
  const deliveryAvailable = account?.is_delivering;

  const [isLoading, setLoading] = useState(false);
  const [formattedTimetable, setFormattedTimeTable] = useState<
    (string | null)[] | null
  >(null);

  const formattedDeliveryCharge = Object.keys(deliveryCharge).map(
    (item) => deliveryCharge[item],
  );

  useEffect(() => {
    const formattedTable: (string | null)[] = [];

    Object.keys(deliveryTimetable).forEach((_, index: number) => {
      const slot = deliveryTimetable[index];
      if (slot) {
        const firstPart = slot.split("-")[0];
        const secondPart = slot.split("-")[1];

        const lastPartHour = Number(secondPart.split(":")[0]);
        const lastPartMinute = secondPart.split(":")[1];
        let formattedHour;
        if (lastPartHour === 24) {
          formattedHour = 12;
        } else if (lastPartHour === 25) {
          formattedHour = 1;
        } else if (lastPartHour === 26) {
          formattedHour = 2;
        } else if (lastPartHour === 27) {
          formattedHour = 3;
        } else {
          formattedHour = lastPartHour;
        }
        formattedTable.push(
          `${firstPart} - ${formattedHour}:${lastPartMinute}`,
        );
      } else {
        formattedTable.push(null);
      }
    });

    setFormattedTimeTable(formattedTable);
  }, [deliveryTimetable]);

  const handleDeliveryStatus = async () => {
    if (id == null) return;
    setLoading(true);
    try {
      const updatedData = await toggleDeliveryStatus(
        token,
        id,
        !deliveryAvailable,
      );
      store.account = updatedData.data;
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView
      className="flex-1 bg-stone-100"
      contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      <View className="rounded-2xl border border-stone-200 bg-white overflow-hidden mb-5">
        <View className="px-4 py-4 flex-row items-center justify-between">
          <View>
            <Text className="text-xs font-semibold text-stone-500 uppercase tracking-wide">
              Delivery
            </Text>
            <View className="flex-row items-center mt-1.5">
              <View
                className={`w-2.5 h-2.5 rounded-full mr-2 ${
                  deliveryAvailable ? "bg-emerald-500" : "bg-red-500"
                }`}
              />
              <Text className="text-base font-bold text-stone-900">
                {deliveryAvailable ? "Active" : "Off"}
              </Text>
            </View>
          </View>
          <Pressable
            disabled={isLoading}
            onPress={handleDeliveryStatus}
            android_ripple={{ color: "rgba(255,255,255,0.2)" }}
            className={`min-w-[88px] px-4 py-2.5 rounded-xl items-center ${
              deliveryAvailable ? "bg-red-600" : "bg-emerald-600"
            }`}
          >
            {isLoading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text className="font-bold text-white text-sm">
                {deliveryAvailable ? "Turn off" : "Turn on"}
              </Text>
            )}
          </Pressable>
        </View>
      </View>

      {formattedTimetable && (
        <View className="mb-5">
          <Text className="text-[11px] font-semibold text-stone-500 uppercase tracking-wide mb-2 px-0.5">
            Delivery hours
          </Text>
          <View className="rounded-2xl border border-stone-200 bg-white px-4 py-2">
            {formattedTimetable.map((item, index: number) => (
              <TimeCard
                key={index}
                item={item}
                index={index}
                source={"delivery"}
              />
            ))}
          </View>
        </View>
      )}

      <View>
        <Text className="text-[11px] font-semibold text-stone-500 uppercase tracking-wide mb-2 px-0.5">
          Mileage charges
        </Text>
        <View className="rounded-2xl border border-stone-200 bg-white px-4 py-2">
          {formattedDeliveryCharge.map((item: string, index: number) => (
            <DeliveryChargeCard key={index} item={item} index={index} />
          ))}
        </View>
      </View>
    </ScrollView>
  );
}
