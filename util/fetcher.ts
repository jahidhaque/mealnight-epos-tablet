/*
|----------------------------------------------------
| to fetch data
|----------------------------------------------------
*/

import { config } from "@/config";

const BASE_URL = config.API;

export const toggleOnlineStatus = async (
  token: string,
  takeawayId: number,
  status: boolean,
) => {
  const response = await fetch(
    `${BASE_URL}/v2/online-status/${takeawayId}/${status}`,
    {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${token}`,
        accept: "application/json",
        source_domain: "public",
      },
    },
  );
  return response.json();
};
export const toggleDeliveryStatus = async (
  token: string,
  takeawayId: number,
  status: boolean,
) => {
  const response = await fetch(
    `${BASE_URL}/v2/delivery-status/${takeawayId}/${status}`,
    {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${token}`,
        accept: "application/json",
        source_domain: "public",
      },
    },
  );
  return response.json();
};

export const currentOrder = async (token: string, takeawayId: number) => {
  const response = await fetch(`${BASE_URL}/v2/current-orders/${takeawayId}`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${token}`,
      accept: "application/json",
      source_domain: "public",
    },
  });
  return response.json();
};

export const updateOrderStatus = async (
  token: string,
  orderId: number,
  column: string,
  status: boolean,
) => {
  let url;

  switch (column) {
    case "on-the-way":
      url = `${BASE_URL}/v2/order/on-the-way/${orderId}`;
      break;

    case "ready-for-collection":
      url = `${BASE_URL}/v2/order/ready-to-collect/${orderId}`;
      break;

    case "accepted":
      url = `${BASE_URL}/v2/order/accept/${orderId}`;
      break;

    default:
      url = `${BASE_URL}/v2/order/complete/${orderId}`;
      break;
  }

  const response = await fetch(url, {
    method: "PATCH",
    headers: {
      Authorization: `Bearer ${token}`,
      accept: "application/json",
      source_domain: "public",
    },
    body: JSON.stringify({ status }),
  });
  return response.json();
};

export const reportIssue = async (message: string, errorMsg: string) => {
  await fetch("https://api.mealnight.com/mail/system-issue", {
    method: "post",
    body: JSON.stringify({
      system: "Issue reported from the client side Android EPOS Tablet. ",
      issue: `${message} ${errorMsg}`,
    }),
  });
};

export const updateCookingTime = async (
  collection: number,
  delivery: number,
  takeawayId: number,
  token: string,
) => {
  const response = await fetch(`${BASE_URL}/v2/cooking-time/${takeawayId}`, {
    method: "PATCH",
    headers: {
      Authorization: `Bearer ${token}`,
      accept: "application/json",
      source_domain: "public",
    },
    body: JSON.stringify({ collection, delivery }),
  });
  return response.json();
};

export const toggleMenuItem = async (
  token: string,
  takeawayId: number,
  id: number,
  status: boolean,
) => {
  const response = await fetch(
    `${BASE_URL}/v2/menu/${takeawayId}/available/${id}/${status}`,
    {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${token}`,
        accept: "application/json",
        source_domain: "public",
      },
    },
  );

  if (response.ok) {
    return response.json();
  } else {
    throw new Error("Failed to toggle menu item availability");
  }
};
export const updateMenuItem = async (
  token: string,
  takeawayId: number,
  id: number,
  payload: any,
) => {
  const response = await fetch(
    `${BASE_URL}/v2/menu/item/update/${id}/${takeawayId}`,
    {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${token}`,
        accept: "application/json",
        source_domain: "public",
      },
      body: JSON.stringify(payload),
    },
  );

  if (response.ok) {
    return response.json();
  } else {
    throw new Error("Failed to toggle menu item availability");
  }
};
