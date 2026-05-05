import { View, Text } from "react-native";
import { cartCustomer } from "@/type/general";

export default function CustomerCard({ customer }: { customer: cartCustomer }) {
  const delivery = JSON.parse(customer.delivery);
  return (
    <View
      className={
        "w-full justify-center items-center flex flex-col bg-gray-200 rounded p-3 "
      }
    >
      <Text
        className={
          "text-sm capitalize text-muted-foreground text-stone-950 font-bold"
        }
      >
        {customer.name}, {delivery.mobile},{" "}
        {delivery.method
          ? "Collection"
          : delivery.Street + ", " + delivery.Postcode}
      </Text>
    </View>
  );
}
