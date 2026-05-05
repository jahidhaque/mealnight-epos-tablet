import { useEffect, useState } from "react";
import { View, Text, Image, TouchableOpacity } from "react-native";

type paymentMethodType = {
  cash: boolean;
  card: boolean;
};

export default function TakeawayHeader({
  foodTypeImage,
  profileImageUrl,
  name,
}: {
  foodTypeImage: string;
  profileImageUrl: string;
  name: string;
}) {


  return (
    <>
      <View className={"w-full relative"}>
        <Image
          source={{
            uri: foodTypeImage,
            width: undefined,
            height: 160,
          }}
        />

        <View className={"absolute rounded bg-white bottom-3 left-2"}>
          <Image
            className={"rounded"}
            width={40}
            height={40}
            source={{
              uri: `${profileImageUrl}`,
            }}
          />
        </View>
      </View>

      <View className={"flex flex-col pb-5 bg-white"}>
        <View
          className={"w-full py-2 px-4 flex flex-row justify-start items-center space-x-2.5"}>
          <Text
            className={
              "font-semibold text-lg text-slate-950 text-muted-foreground capitalize"
            }>{name}</Text>

        </View>

      </View>
    </>
  );
}
