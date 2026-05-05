/*
|----------------------------------------------------
| setting store for the menu use.
|----------------------------------------------------
*/

import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";

type OrderState = {
  menu: string | null;
  setMenu: () => void;
};

export const useMenuStore = create(
  persist<OrderState>(
    (set) => ({
      menu: null,
      setMenu: () => {
        return set((state) => {
          return {
            ...state,
            menu: state.menu,
          };
        });
      },
    }),
    {
      name: "menu-store",
      storage: createJSONStorage(() => AsyncStorage),
    },
  ),
);
