/*
|----------------------------------------------------
| delivery time card.
|----------------------------------------------------
*/

import { useState } from "react";

import { Text, Pressable } from "react-native";
import { dayOfTheWeek } from "@/util/global";
import EditTimeCard from "@/components/edit-time-card";

export default function TimeCard({
  item,
  index,
  source,
}: {
  item: string | null;
  index: number;
  source: string;
}) {
  const [open, setOpen] = useState(false);
  const [time, setTime] = useState({
    index: 0,
    item: null,
  });

  return (
    <>
      {open && time.index === index ? (
        <EditTimeCard
          open={open}
          setOpen={setOpen}
          time={time}
          source={source}
        />
      ) : null}
      <Pressable
        onPress={() => {
          setTime({ index, item });
          setOpen(true);
        }}
        className="py-3 border-b border-stone-100 flex-row justify-between items-center active:bg-stone-50"
      >
        <Text className="text-[15px] font-bold text-stone-900">
          {dayOfTheWeek(index)}
        </Text>
        <Text
          className="text-sm text-stone-600 text-right max-w-[58%]"
          numberOfLines={2}
        >
          {item === null ? "Closed" : item}
        </Text>
      </Pressable>
    </>
  );
}
