/*
|----------------------------------------------------
| ui for menu option item such as size, extra
|----------------------------------------------------
*/

import {
  View,
  Text,
  TextInput,
  KeyboardAvoidingView,
  TouchableWithoutFeedback,
  Keyboard,
} from "react-native";

export default function MenuOptionItem({
  singleOption,
}: {
  name: string;
  price?: string;
}) {
  const { item } = singleOption;

  return (
    <KeyboardAvoidingView
      className={
        "w-full flex my-2 flex-row justify-between items-start space-x-2.5"
      }
    >
      <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
        <TextInput
          defaultValue={item.name}
          className={
            "w-[160px] border border-gray-300 rounded p-1 h-10 text-sm font-semibold text-slate-900 text-muted-foreground"
          }
        />
      </TouchableWithoutFeedback>

      <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
        <TextInput
          defaultValue={item.price || 0}
          className={
            "w-[60px] border border-gray-300 rounded p-1 h-10 text-sm font-semibold text-slate-900 text-muted-foreground"
          }
        />
      </TouchableWithoutFeedback>
    </KeyboardAvoidingView>
  );
}
