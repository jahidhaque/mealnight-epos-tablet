import { View, Text } from "react-native";

export default function DeliveryChargeCard({
  item,
  index,
}: {
  item: string;
  index: number;
}) {
  return (
    <View
      style={{
        display: "flex",
        flexDirection: "row",
        justifyContent: "space-between",
        marginVertical: 2.5,
      }}
    >
      <Text>{index} (miles)</Text>
      <Text>&pound;{item}</Text>
    </View>
  );
}
