import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";

type StoredUser = {
  id: string | null;
  alias: string | null;
  password: string | null;
  name?: string | null;
  takeaway?: string | null;
  takeawayId?: number | null;
  email?: string | null;
  mobile?: string | null;
  roles?: number | null;
};

type UserStore = {
  hasLoggedIn: boolean;
  reload: boolean;
  setReload: () => void;
  user: StoredUser | null;
  setAuth: () => void;
  completeTwoFactor: () => void;
  resetAuth: () => void;
  setLoginChallenge: (payload: {
    token: string;
    user: Omit<StoredUser, "password">;
    password: string;
    account: unknown;
    menu: unknown;
    rabbitmq?: string | null;
    uuid: string;
  }) => void;
  token: string | null;
  uuid: string | null;
  rabbitmq: string | null;
  hasNewOrder: boolean;
  setOrder: () => void;
  isConnectedWithOrderQueue: boolean;
  setOrderQueueConnection: () => void;
  account: any;
  menu: any;
  printQueue: any;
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
      rabbitmq: null,
      hasNewOrder: false,
      isConnectedWithOrderQueue: false,
      setAuth: () => set({ hasLoggedIn: true }),
      completeTwoFactor: () => set({ hasLoggedIn: true }),
      resetAuth: () =>
        set({
          hasLoggedIn: false,
          user: {
            id: null,
            alias: null,
            password: null,
          },
          token: null,
          uuid: null,
          rabbitmq: null,
          account: null,
          menu: null,
          printQueue: null,
        }),
      setLoginChallenge: ({
        token,
        user,
        password,
        account,
        menu,
        rabbitmq,
        uuid,
      }) =>
        set({
          hasLoggedIn: false,
          token,
          user: {
            id: user.id,
            alias: user.alias,
            password,
            name: user.name ?? null,
            takeaway: user.takeaway ?? null,
            takeawayId: user.takeawayId ?? null,
            email: user.email ?? null,
            mobile: user.mobile ?? null,
            roles: user.roles ?? null,
          },
          account,
          menu,
          rabbitmq: rabbitmq ?? null,
          uuid,
        }),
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
