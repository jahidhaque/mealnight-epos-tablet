/*
|----------------------------------------------------
| save account details here.
|----------------------------------------------------
*/

import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { accountType } from "@/type/general";

type OrderState = {
  account: accountType | null;
  setAccount: () => void;
};

export const useAccountStore = create(
  persist<OrderState>(
    (set) => ({
      account: null,
      setAccount: () => {
        return set((state) => {
          return {
            ...state,
            account: state.account,
          };
        });
      },
    }),
    {
      name: "account-store",
      storage: createJSONStorage(() => AsyncStorage),
    },
  ),
);
