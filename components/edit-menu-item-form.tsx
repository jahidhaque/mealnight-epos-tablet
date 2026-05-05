/*
|----------------------------------------------------
| edit menu item form for
|----------------------------------------------------
*/

import { View, Text, Pressable, TextInput } from "react-native";
import { useForm, Controller } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { menuItem } from "@/type/general";

const schema = z.object({
  name: z.string(),
  price: z
    .number()
    .gt(0, { message: "Please enter an amount greater than $0." }),
  description: z.string(),
});

export default function EditMenuItemForm({
  modalContent,
  token,
  takeawayId,
  itemId,
}: {
  modalContent: menuItem;
  itemId: number;
  token: string;
  takeawayId: number;
}) {
  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      name: modalContent?.name,
      price: modalContent.price ? Number(modalContent.price) : 0.0,
      description: modalContent?.description || "",
    },
  });

  const onSubmit = async (data: z.infer<typeof schema>) => {
    console.log("form data", data);
  };

  return (
    <View className={"w-full flex flex-col px-8 space-y-2.5"}>
      <Controller
        control={control}
        name="name"
        render={({ field: { onChange, onBlur, value } }) => (
          <TextInput
            className={`border ${errors.name ? "border-red-500" : "border-slate-300"} p-2 mb-5 rounded`}
            onBlur={onBlur}
            onChangeText={onChange}
            value={value}
            defaultValue={modalContent.name}
            placeholder="Enter item name"
          />
        )}
      />

      <Controller
        control={control}
        name="price"
        render={({ field: { onChange, onBlur, value } }) => (
          <TextInput
            inputMode={"decimal"}
            className={`border ${errors.price ? "border-red-500" : "border-slate-300"} p-2 mb-5 rounded`}
            onBlur={onBlur}
            onChangeText={(value) => onChange(Number(value))}
            value={value}
            defaultValue={modalContent.price}
            placeholder="Enter item price"
          />
        )}
      />

      {modalContent.description ? (
        <>
          <Controller
            control={control}
            name="description"
            render={({ field: { onChange, onBlur, value } }) => (
              <TextInput
                multiline={true}
                className={`border ${errors.description ? "border-red-500" : "border-slate-300"} p-2 mb-5 rounded`}
                onBlur={onBlur}
                onChangeText={onChange}
                value={value}
                defaultValue={modalContent.description}
                placeholder="Enter item description"
              />
            )}
          />
        </>
      ) : null}

      <Pressable
        onPress={handleSubmit(onSubmit)}
        className={"bg-orange-500 p-3 rounded mt-5"}
      >
        <Text className={"text-white text-center font-semibold"}>
          Save Changes
        </Text>
      </Pressable>
    </View>
  );
}
