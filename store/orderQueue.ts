import { create } from "zustand";
import AsyncStorage from "@react-native-async-storage/async-storage";
import nanoid from "react-native-uuid";

type QItem = {
  id: string;
  type: "ORDER" | "ACK" | "PRINT";
  payload: any;
  ts: number;
  tries: number;
};
type QState = {
  items: QItem[];
  push: (i: Omit<QItem, "id" | "ts" | "tries">) => Promise<void>;
  pop: () => Promise<QItem | undefined>;
  peekAll: () => QItem[];
  markTried: (id: string) => Promise<void>;
  remove: (id: string) => Promise<void>;
  hydrate: () => Promise<void>;
  flushToDisk: () => Promise<void>;
};

const KEY = "mn.queue.v1";

export const useQueue = create<QState>((set, get) => ({
  items: [],
  async hydrate() {
    const raw = await AsyncStorage.getItem(KEY);
    set({ items: raw ? JSON.parse(raw) : [] });
  },
  peekAll() {
    return get().items;
  },
  async push(i) {
    const item: QItem = {
      id: String(nanoid.v4?.() ?? Date.now()),
      ts: Date.now(),
      tries: 0,
      ...i,
    };
    const items = [...get().items, item];
    set({ items });
    await AsyncStorage.setItem(KEY, JSON.stringify(items));
  },
  async pop() {
    const [first, ...rest] = get().items;
    if (!first) return undefined;
    set({ items: rest });
    await AsyncStorage.setItem(KEY, JSON.stringify(rest));
    return first;
  },
  async markTried(id) {
    const items = get().items.map((i) =>
      i.id === id ? { ...i, tries: i.tries + 1 } : i,
    );
    set({ items });
    await AsyncStorage.setItem(KEY, JSON.stringify(items));
  },
  async remove(id) {
    const items = get().items.filter((i) => i.id !== id);
    set({ items });
    await AsyncStorage.setItem(KEY, JSON.stringify(items));
  },
  async flushToDisk() {
    await AsyncStorage.setItem(KEY, JSON.stringify(get().items));
  },
}));
