import { Pressable, Text } from "react-native";

type Props = {
  title: string;
  handeOnPress: () => void;
};
export default function MnButton(props: Props) {
  const { title, handeOnPress } = props;
  return <Pressable onPress={handeOnPress} {...props} />;
}
