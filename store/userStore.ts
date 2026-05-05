import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";

type UserStore = {
  hasLoggedIn: boolean;
  reload: boolean;
  setReload: () => void;
  user: {
    id: string | null;
    alias: string | null;
    password: string | null;
  } | null;
  setAuth: () => void;
  token: string | null;
  uuid: string | null;
  hasNewOrder: boolean;
  setOrder: () => void;
  isConnectedWithOrderQueue: boolean;
  setOrderQueueConnection: () => void;
  account: null | string | {};
  menu: null | string | {};
  printQueue: null | string | {};
  issue:
    | null
    | string
    | {
        message: string;
        type: string;
        action: string;
      };
  NoPrintCopy: 1;
  setNoPrintCopy: (copy: number) => void;
  printFontSize: "default" | "medium" | "large";
  setPrintFontSize: (size: "default" | "medium" | "large") => void;
};

export const useUserStore = create(
  persist<UserStore>(
    (set, get) => ({
      hasLoggedIn: false,
      reload: false,
      setReload: () => {
        set((state) => {
          return {
            ...state,
            reload: !state.reload,
          };
        });
      },
      user: {
        id: null,
        alias: null,
        password: null,
      },
      token: null,
      uuid: null,
      hasNewOrder: false,
      isConnectedWithOrderQueue: false,
      setAuth: () => {
        set((state) => {
          return {
            ...state,
            hasLoggedIn: !state.hasLoggedIn,
            token: state.token,
            uuid: state.uuid,
            user: {
              id: state?.user?.id,
              alias: state?.user?.id,
              password: state?.user?.password,
            },
          };
        });
      },
      setOrder: () => {
        set((state) => {
          return {
            ...state,
            hasNewOrder: !state.hasNewOrder,
          };
        });
      },
      setOrderQueueConnection: () => {
        set((state) => {
          return {
            ...state,
            isConnectedWithOrderQueue: !state.isConnectedWithOrderQueue,
          };
        });
      },
      account: null,
      menu: null,
      printQueue: null,
      issue: null,
      NoPrintCopy: 1,
      setNoPrintCopy: (copy) => {
        set((state) => {
          return {
            ...state,
            NoPrintCopy: copy,
          };
        });
      },
        printFontSize: "default",
        setPrintFontSize: (size) => {
            set((state) => ({
                ...state,
                printFontSize: size,
            }));
        },
    }),
    {
      name: "mn-chef",
      storage: createJSONStorage(() => AsyncStorage),
    },
  ),
);
