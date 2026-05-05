/*
|----------------------------------------------------
| making an order store to keep track of the order.
|----------------------------------------------------
*/

import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { OrderStatusType, OrderType } from "@/type/general";

type OrderState = {
  orders: OrderType[];
  addOrder: (order: OrderType) => void;
  removeOrders: () => void;
  removeOrder: (orderId: number) => void;
  updateOrder: (orderId: number, status: OrderStatusType) => void;
};

export const useOrderState = create(
  persist<OrderState>(
    (set) => ({
      orders: [],
      addOrder: (order: OrderType) => {
        return set((state) => {
          return {
            ...state,
            orders: [{ ...order }, ...state.orders],
          };
        });
      },
      removeOrders: () => {
        return set((state) => {
          return {
            ...state,
            orders: [],
          };
        });
      },
      removeOrder: (orderId: number) => {
        return set((state) => {
          return {
            ...state,
            orders: state.orders.filter((order) => order.id !== orderId),
          };
        });
      },
      updateOrder: (orderId: number, status: OrderStatusType) => {
        return set((state) => {
          return {
            ...state,
            orders: state.orders.map((order) => {
              if (order.id === orderId) {
                return {
                  ...order,
                  orderStatus: status,
                };
              }
              return order;
            }),
          };
        });
      },
    }),
    {
      name: "order-store",
      storage: createJSONStorage(() => AsyncStorage),
    },
  ),
);
