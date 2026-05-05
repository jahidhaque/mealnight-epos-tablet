// src/services/printOrder.ts
import { BLEPrinter, COMMANDS } from "@haroldtran/react-native-thermal-printer";

type CartItem = {
  name: string;
  qty: number;
  priceEachPennies: number;
  totalPennies: number;
};

const WIDTH = 30; // character columns (58mm); font weight/size left to printer / device settings
const BOTTOM_MARGIN_LINES = 6;

const T = COMMANDS.TEXT_FORMAT;
const CT = T.TXT_ALIGN_CT;
const LT = T.TXT_ALIGN_LT;
const B1 = T.TXT_BOLD_ON;
const B0 = T.TXT_BOLD_OFF;

// --- Low-level ESC/POS helpers ---
// Partial cut: GS V 1  (fallback-safe: most cutters accept 0x1D 0x56 0x01)
const CUT_PARTIAL = `\x1D\x56\x01`;
const TXT_NORMAL = `\x1D\x21\x00`;
const TXT_TALL = `\x1D\x21\x01`; // normal width, double height: close to the printer's "32 size" sample
const TXT_BIG = `\x1D\x21\x11`; // double width + double height for the main header
const HEADER_WIDTH = Math.floor(WIDTH / 2);

// Helpers
function lr(label: string, value: string, width = WIDTH) {
  const l = (label ?? "").trim();
  const v = (value ?? "").trim();
  const maxLeft = Math.max(0, width - v.length - 1);
  const L = l.length > maxLeft ? l.slice(0, maxLeft) : l;
  const spaces = Math.max(1, width - L.length - v.length);
  return L + " ".repeat(spaces) + v;
}

/** Single-line cleanup when an item has no segment text (edge case). */
function sanitizeOneLineItemName(input: any): string {
  let s = String(input ?? "");
  s = s.replace(/<br\s*\/?>/gi, " ");
  s = s.replace(/[\r\n\u000B\u000C\u0085\u2028\u2029]+/g, " ");
  s = s.replace(/[\x00-\x09\x0B-\x1F\x7F]/g, " ");
  s = s.replace(/\s*\\\s*/g, " / ");
  return s.replace(/\s+/g, " ").trim();
}

/**
 * Split cart item name on newlines (JSON `\n`, real newlines, literal `\\n`).
 */
function splitItemNameSegments(input: any): string[] {
  let s = String(input ?? "");
  s = s.replace(/<br\s*\/?>/gi, "\n");
  s = s.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  s = s.replace(/\\n/g, "\n");
  const parts = s
    .split("\n")
    .map((p) =>
      p
        .replace(/[\x00-\x09\x0B-\x1F\x7F]/g, " ")
        .replace(/\s*\\\s*/g, " / ")
        .replace(/\s+/g, " ")
        .trim(),
    );
  return parts.filter((p) => p.length > 0);
}

function wordWrapSimple(text: string, cols: number): string[] {
  if (!Number.isFinite(cols) || cols <= 1) return [text];
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    if (!cur) {
      cur = w;
      continue;
    }
    if (cur.length + 1 + w.length <= cols) {
      cur += " " + w;
    } else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

/** Word-wrap one segment with a first-line prefix and continuation prefix (column-aware). */
function wordWrapWithPrefixes(
  text: string,
  firstPrefix: string,
  contPrefix: string,
  width: number,
): string[] {
  const words = String(text).trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];

  const lines: string[] = [];
  let wordIdx = 0;

  while (wordIdx < words.length) {
    const prefix = lines.length === 0 ? firstPrefix : contPrefix;
    let line = prefix;

    while (wordIdx < words.length) {
      const w = words[wordIdx]!;
      const tryAdd = line === prefix ? prefix + w : line + " " + w;
      if (tryAdd.length <= width) {
        line = tryAdd;
        wordIdx++;
      } else {
        if (line !== prefix) {
          break;
        }
        const room = width - prefix.length;
        if (room < 1) {
          lines.push(prefix.slice(0, width));
          break;
        }
        lines.push(prefix + w.substring(0, room));
        const rest = w.substring(room);
        if (rest) {
          words[wordIdx] = rest;
        } else {
          wordIdx++;
        }
        break;
      }
    }

    if (line !== prefix) {
      lines.push(line);
    }
  }

  return lines;
}

/** Build physical lines; price on last line (right). */
function buildCartItemLinesForPrint(
  qty: number,
  rawName: any,
  priceStr: string,
  width: number,
): string[] {
  const segments = splitItemNameSegments(rawName);
  const body: string[] = [];

  if (segments.length === 0) {
    const fallback = sanitizeOneLineItemName(rawName) || "Item";
    const qtyName = `${qty}x ${fallback}`;
    return wrapItemLinesWithPricePlain(qtyName, priceStr, width);
  }

  for (let si = 0; si < segments.length; si++) {
    const seg = segments[si]!;
    const firstPrefix = si === 0 ? `${qty}x ` : "  ";
    const contPrefix = si === 0 ? "   " : "  ";
    const wrapped = wordWrapWithPrefixes(seg, firstPrefix, contPrefix, width);
    body.push(...wrapped);
  }

  return appendPriceToPhysicalLines(body, priceStr, width);
}

function appendPriceToPhysicalLines(
  lines: string[],
  priceStr: string,
  width: number,
): string[] {
  if (lines.length === 0) return [padLeft(priceStr, width)];
  const out = lines.slice(0, -1);
  const lastText = lines[lines.length - 1]!;
  const gap = width - lastText.length - priceStr.length;
  if (gap >= 0) {
    out.push(lastText + " ".repeat(gap) + priceStr);
  } else {
    out.push(lastText);
    out.push(padLeft(priceStr, width));
  }
  return out;
}

/** Wrap qty+name so the price sits on the last line (single-line name path). */
function wrapItemLinesWithPricePlain(
  qtyName: string,
  priceStr: string,
  width: number,
): string[] {
  const reserve = Math.min(width - 1, priceStr.length + 1);
  const textCols = Math.max(6, width - reserve);
  const wrapped = wordWrapSimple(qtyName, textCols);
  if (wrapped.length === 0) return [padLeft(priceStr, width)];
  return appendPriceToPhysicalLines(wrapped, priceStr, width);
}

function padLeft(text: string, width: number): string {
  const t = String(text);
  if (t.length >= width) return t;
  return " ".repeat(width - t.length) + t;
}

const money = (p: number) => (p / 100).toFixed(2);

function resetText() {
  return `${B0}${TXT_NORMAL}${LT}`;
}

function bigCenterLines(text: string) {
  return wordWrapSimple(text, HEADER_WIDTH)
    .map((line) => `${CT}${B1}${TXT_BIG}${line}\n`)
    .join("");
}

function tallLine(text: string, align = LT, bold = false) {
  return `${align}${bold ? B1 : ""}${TXT_TALL}${text}\n${resetText()}`;
}

export async function printOrder58mm(opts: {
  takeawayName: string;
  orderId: string | number;
  createdAtDisplay: string;
  items: CartItem[];
  totalPennies: number;
  paid: boolean;

  customerName?: string;
  customerMobile?: string;

  deliveryMethod?: {
    method?: string;
    Street?: string | null;
    Postcode?: string | null;
    [k: string]: any;
  };

  deliveryTime?: string | null;
  kitchenNote?: string | null;
}) {
  await BLEPrinter.init();

  const hasKitchenNote =
    !!opts.kitchenNote &&
    opts.kitchenNote !== "null" &&
    opts.kitchenNote.toString().trim().length > 0;

  const COLS_NORMAL = WIDTH;
  const COLS_ITEM = WIDTH;

  let out = "";

  out += bigCenterLines(opts.takeawayName);
  out += resetText();
  out += tallLine(`Order #${opts.orderId}`, CT, true);
  out += `${CT}${opts.createdAtDisplay}\n`;

  out += `${LT}${"-".repeat(WIDTH)}\n`;

  if (opts.customerName || opts.customerMobile) {
    out += tallLine(`Customer - ${opts.customerName ?? ""}`, LT, true);
    if (opts.customerMobile) {
      out += `${LT}${opts.customerMobile}\n`;
    }
    out += `${LT}${"-".repeat(WIDTH)}\n`;
  }

  // --- Delivery display (robust) ---
  const dm = opts.deliveryMethod || {};
  const street =
    dm.street ??
    dm.Street ??
    dm.address ??
    dm.Address ??
    dm.address1 ??
    dm.line1 ??
    dm.Line1 ??
    null;
  const area = dm.area ?? dm.Area ?? null;
  const city = dm.city ?? dm.City ?? dm.town ?? dm.Town ?? null;
  const postcode = dm.postcode ?? dm.Postcode ?? dm.zip ?? dm.Zip ?? null;

  const methodRawOriginal = (dm.method ?? "").toString().trim();
  const methodLower = methodRawOriginal.toLowerCase();
  const isExplicitCollection =
    methodLower === "store_pickup" ||
    methodLower === "store-pickup" ||
    methodLower === "pickup" ||
    methodLower === "collection" ||
    methodLower === "collect" ||
    methodLower === "pick-up";
  const hasAddress = !!(street || area || city || postcode);
  const hasDeliveryCharge = Array.isArray(opts.items)
    ? opts.items.some((it) => String(it?.name ?? "").toLowerCase().includes("delivery"))
    : false;
  const isExplicitDelivery = methodLower === "home_delivery" || methodLower === "delivery";

  const isCollection = isExplicitCollection;
  const isDelivery = !isCollection && (isExplicitDelivery || hasAddress || hasDeliveryCharge);
  const methodRaw = methodRawOriginal || (isDelivery ? "Delivery" : isCollection ? "Collection" : "");

  const deliveryLines: string[] = [];
  if (isCollection) {
    deliveryLines.push("Collection");
  } else if (isDelivery) {
    if (street) deliveryLines.push(String(street));
    if (area) deliveryLines.push(String(area));
    if (city) deliveryLines.push(String(city));
    if (postcode) deliveryLines.push(String(postcode).toUpperCase());
    if (deliveryLines.length === 0 && methodRaw) deliveryLines.push(methodRaw);
  } else if (methodRaw) {
    deliveryLines.push(methodRaw);
  }

  const hasDeliveryTime = !!opts.deliveryTime && String(opts.deliveryTime).trim().length > 0;
  const deliveryTimeValue = hasDeliveryTime ? String(opts.deliveryTime).trim() : "";

  if (isCollection) {
    const collectionLine = hasDeliveryTime
      ? `Collection at ${deliveryTimeValue}`
      : "Collection";
    out += tallLine(collectionLine, LT, true);
  } else {
    if (isDelivery || methodRaw || hasAddress) {
      out += tallLine("Delivery", LT, true);
      for (const line of deliveryLines) {
        out += `${LT}${line}\n`;
      }
    }

    if (hasDeliveryTime) {
      const dtLine = lr("Delivery time", deliveryTimeValue, COLS_NORMAL);
      out += `${LT}${dtLine}\n`;
    }
  }

  out += `${LT}${"-".repeat(WIDTH)}\n`;

  if (hasKitchenNote) {
    out += tallLine("Kitchen note", LT, true);
    const noteLines = wordWrapSimple(
      opts.kitchenNote!.toString().trim(),
      COLS_NORMAL,
    );
    for (const nl of noteLines) {
      out += `${LT}${nl}\n`;
    }
    out += `${LT}${"-".repeat(WIDTH)}\n`;
  }

  const amountStr = money(opts.totalPennies);
  out += tallLine(lr("Total", amountStr, COLS_NORMAL), LT, true);
  out += tallLine(opts.paid ? "Paid" : "Not Paid", CT, true);
  out += `${LT}${"-".repeat(WIDTH)}\n`;

  out += tallLine("Items", LT, true);
  out += "\n";
  const itemsLen = opts.items.length;
  for (let i = 0; i < itemsLen; i++) {
    const it = opts.items[i];
    const priceStr = money(it.totalPennies);
    const lines = buildCartItemLinesForPrint(
      it.qty,
      it.name,
      priceStr,
      COLS_ITEM,
    );
    for (const line of lines) {
      out += tallLine(line, LT, true);
    }
    if (i < itemsLen - 1) {
      out += "\n";
    } else {
      out += "\n".repeat(BOTTOM_MARGIN_LINES);
    }
  }

  out += `\n${LT}${"-".repeat(WIDTH)}\n`;
  out += "\n".repeat(BOTTOM_MARGIN_LINES);
  out += CUT_PARTIAL;

  await BLEPrinter.printText(out);
}
