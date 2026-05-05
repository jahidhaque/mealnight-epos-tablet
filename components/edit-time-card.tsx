/*
|----------------------------------------------------
| setting up ui to edit time card
|----------------------------------------------------
*/

import { useState } from "react";
import { View, Text, Button, Modal, Pressable } from "react-native";
import { Dropdown } from "react-native-element-dropdown";

import { dayOfTheWeek } from "@/util/global";

export default function EditTimeCard({
  time,
  open,
  setOpen,
  source,
}: {
  time: { index: number; item: string | null };
  open: boolean;
  index: number;
  setOpen: (value: boolean) => void;
}) {
  const day = dayOfTheWeek(time.index);
  const [startTime, setStartTime] = useState(time?.item.split("-")[0]);
  const [endTime, setEndTime] = useState(time?.item.split("-")[1]);

  const hours = [
    { label: "12 midnight", value: "00" },
    { label: "1 AM", value: "01" },
    { label: "2 AM", value: "02" },
    { label: "3 AM", value: "03" },
    { label: "4 AM", value: "04" },
    { label: "5 AM", value: "05" },
    { label: "6 AM", value: "06" },
    { label: "7 AM", value: "07" },
    { label: "8 AM", value: "08" },
    { label: "9 AM", value: "09" },
    { label: "10 AM", value: "10" },
    { label: "11 AM", value: "11" },
    { label: "12 PM", value: "12" },
    { label: "1 PM", value: "13" },
    { label: "2 PM", value: "14" },
    { label: "3 PM", value: "15" },
    { label: "4 PM", value: "16" },
    { label: "5 PM", value: "17" },
    { label: "6 PM", value: "18" },
    { label: "7 PM", value: "19" },
    { label: "8 PM", value: "20" },
    { label: "9 PM", value: "21" },
    { label: "10 PM", value: "22" },
    { label: "11 PM", value: "23" },
    { label: "12 AM", value: "00" },
  ];

  return (
    <Modal
      style={{
        backgroundColor: "white",
        margin: 0,
        padding: 0,
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        width: "100%",
        height: "100%",
      }}
      animationType={"slide"}
      statusBarTranslucent={true}
      transparent={true}
      visible={true}
    >
      <View className={"flex flex-col p-5 mt-10 h-screen bg-white rounded"}>
        <Text
          className={
            "font-semibold text-sm text-slate-900 text-muted-foreground"
          }
        >
          Update Time for {day}
        </Text>

        <View className={"mt-5"}>
          <View className={"flex flex-col w-full"}>
            {/*list of time from 24hrs clock*/}
            <Text className={"text-sm text-muted-foreground text-stone-700"}>
              Start Time
            </Text>

            <View className={"flex flex-row items-center"}>
              <Button
                title={"-"}
                onPress={() => setStartTime((prev) => prev - 1)}
              />
              <Text className={"font-semibold text-lg"}>{startTime}</Text>
              <Button
                title={"+"}
                onPress={() => setStartTime((prev) => prev + 1)}
              />
            </View>
          </View>

          <View className={"flex flex-col w-full"}>
            {/*    end time*/}
            <Text className={"text-sm text-muted-foreground text-stone-700"}>
              End Time
            </Text>

            <View className={"flex flex-row items-center"}>
              <Button
                title={"-"}
                onPress={() => setEndTime((prev) => prev - 1)}
              />
              <Text className={"font-semibold text-lg"}>{endTime}</Text>
              <Button
                title={"+"}
                onPress={() => setEndTime((prev) => prev + 1)}
              />
            </View>
          </View>
        </View>

        <Pressable
          hitSlop={40}
          onPress={() => setOpen(false)}
          className={
            "mt-10 bg-orange-600 justify-center items-center rounded p-3"
          }
        >
          <Text className={"text-white font-semibold text-lg"}>Close</Text>
        </Pressable>
      </View>
    </Modal>
  );
}
