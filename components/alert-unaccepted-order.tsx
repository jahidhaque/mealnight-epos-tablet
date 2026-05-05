// src/components/alert-unaccepted-order.tsx
import { useEffect, useRef } from "react";
import { View, Text } from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import { checkIsBusinessNow } from "@/util/global";
import { Audio } from "expo-av";
import { Ringer } from "@/util/ringer";

export default function NotifyUnAcceptedOrder({
                                                currentTimeTable,
                                                hasOrderNotAccepted,
                                              }: {
  currentTimeTable: string;
  hasOrderNotAccepted: boolean;
}) {
  const soundRef = useRef<Audio.Sound | null>(null);
  const intervalRef = useRef<NodeJS.Timer | null>(null);

  const isBusinessHour = currentTimeTable
    ? checkIsBusinessNow(currentTimeTable).isBusiness
    : false;

  // Preload once, replay on demand
  const ensureSoundLoaded = async () => {
    if (soundRef.current) return soundRef.current;
    const s = new Audio.Sound();
    await s.loadAsync(require("@/assets/audio/notifications.mp3"), {
      isLooping: false,
      shouldPlay: false,
    });
    soundRef.current = s;
    return s;
  };

  const playOnceIfIdle = async () => {
    try {
      // Only play if nobody else is ringing
      if (Ringer.isActive()) return;
      const s = await ensureSoundLoaded();
      await s.setPositionAsync(0);
      await s.replayAsync();
    } catch (err) {
      console.warn("🔊 Sound error:", err);
    }
  };

  useEffect(() => {
    // Start polling only when banner condition is true AND during business hours
    if (isBusinessHour && hasOrderNotAccepted) {
      // Kick a first play quickly (won’t play if Ringer active)
      playOnceIfIdle();

      intervalRef.current = setInterval(() => {
        // Every 3s, try to play once if layout isn’t already ringing
        if (isBusinessHour && hasOrderNotAccepted && !Ringer.isActive()) {
          playOnceIfIdle();
        }
      }, 3000);
    }

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      if (soundRef.current) {
        // Stop & unload cleanly
        soundRef.current.stopAsync().finally(() => {
          soundRef.current?.unloadAsync();
          soundRef.current = null;
        });
      }
    };
  }, [isBusinessHour, hasOrderNotAccepted]);

  return hasOrderNotAccepted ? (
    <View className="flex-row items-center bg-red-100 border border-red-400 rounded-lg px-3 py-3 my-4">
      <MaterialIcons name="error-outline" size={20} color="#b91c1c" />
      <Text className="ml-2 text-red-800 font-semibold text-sm">
        You have unaccepted orders. Please check below
      </Text>
    </View>
  ) : null;
}
