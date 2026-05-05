// src/util/normalizeDelivery.ts
export type NormalizedDelivery = {
  isDelivery: boolean; // inferred final flag
  method?: "home_delivery" | "store_pickup" | "unknown";
  street?: string;
  area?: string;
  city?: string;
  postcode?: string;
  mobile?: string;
};

type CartItem = { name?: string; price?: string | number; quantity?: number };

/**
 * Try very hard to decide if it's delivery:
 * - explicit method says delivery
 * - OR we see address fields (Street/Postcode)
 * - OR cart contains a "Delivery charge" line
 */
export function normalizeDelivery(
  rawDelivery: any,
  cartItems?: CartItem[]
): NormalizedDelivery {
  const dm = rawDelivery || {};
  const rawMethod = String(
    dm.method ?? dm.type ?? dm.mode ?? dm.kind ?? ""
  ).toLowerCase();

  const method: NormalizedDelivery["method"] =
    rawMethod.includes("delivery")
      ? "home_delivery"
      : rawMethod.includes("pickup") || rawMethod.includes("collect")
        ? "store_pickup"
        : "unknown";

  // unify common address fields (keep as lower-case keys)
  const street =
    dm.street ??
    dm.Street ??
    dm.address ??
    dm.Address ??
    dm.address1 ??
    dm.line1 ??
    dm.Line1 ??
    undefined;
  const area = dm.area ?? dm.Area ?? undefined;
  const city = dm.city ?? dm.City ?? dm.town ?? dm.Town ?? undefined;
  const postcode = dm.postcode ?? dm.Postcode ?? dm.zip ?? dm.Zip ?? undefined;
  const mobile = dm.mobile ?? dm.phone ?? dm.Phone ?? undefined;

  // cart hint: "Delivery charge"
  const hasDeliveryCharge = Array.isArray(cartItems)
    ? cartItems.some((it) =>
      String(it?.name ?? "").toLowerCase().includes("delivery")
    )
    : false;

  const hasAddress = !!(street || postcode || city || area);
  const isDelivery =
    method === "home_delivery" || hasAddress || hasDeliveryCharge;

  return { isDelivery, method, street, area, city, postcode, mobile };
}
