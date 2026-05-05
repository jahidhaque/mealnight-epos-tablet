/*
|----------------------------------------------------
| setting up type
|----------------------------------------------------
*/

export type OrderStatusType = {
  completed?: boolean;
  deliverySent?: boolean;
  ready: {
    status: boolean;
  };
  complaint: {
    status: boolean;
  };
};

export type OrderType = {
  id: number;
  cart: string;
  orderId: string;
  customer: string;
  price: number;
  delivery_method: string;
  paymentMethod: string;
  kitchen_note: string;
  deposited: boolean;
  isPreOrder: boolean;
  deliveryTime: string;
  guestCheckout: boolean;
  mealtimeInMunutes: number;
  source: string;
  orderStatus: OrderStatusType;
  printed: {
    status: boolean;
    printedAt: string | null;
  };
  createdAt: Date;
};

export type accountType = {
  offLine: boolean;
  collection: boolean;
  delivery: boolean;
  deliveryCharge: {
    [key: string]: string;
  };
  minOrderForDelivery: number;
  deliveryTimetable: {
    [key: string]: string;
  };
  cookingTime: {
    ct: number;
    dlvy: number;
  };
  telephone: string;
  address: string;
  email: string;
  kitchen: string;
  takeawayId: number;
  id: string;
  tariff: {};
  alias: string;
  discount: {};
  timetable: {};
};

export type optionProps = {
  name: string;
  optionFor: string;
  required?: boolean;
  unavailable?: boolean;
  options: [
    {
      name: string;
      price?: string;
      unavailable?: boolean;
    },
  ];
};

export type listItemProps = {
  id: string;
  item: string;
  price: string;
  unavailable?: boolean;
  edited?: boolean;
  option?: optionProps[];
};

export type menuProps = {
  name: string;
  i?: string;
  srl: number;
  tag?: string;
  lst: listItemProps[];
  unavailable?: boolean;
};

export type cartItem = {
  id: string | number;
  name: string;
  price: string;
  unitPrice: number;
  quantity: number;
  serial: number;
  section: string;
};

export type cartCustomer = {
  name: string;
  email: string;
  delivery: {
    mobile: string;
    method?: string;
    Street?: string;
    Postcode?: string;
  };
};

export type menuItem = {
  id: number;
  description: string | null;
  image: string | null;
  name: string;
  option_json: {} | null;
  parent_item_id: number;
  price: number | null;
  takeaway_id: number;
  type: string;
  weight: number;
  updated_at: Date;
  created_at: Date;
};
