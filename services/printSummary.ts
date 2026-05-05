// src/services/printSummary.ts
import { BLEPrinter, COMMANDS } from "@haroldtran/react-native-thermal-printer";

type Row = [string, string];

const WIDTH = 30;

// ESC/POS helpers
const CT = COMMANDS.TEXT_FORMAT.TXT_ALIGN_CT;
const LT = COMMANDS.TEXT_FORMAT.TXT_ALIGN_LT;
const B1 = COMMANDS.TEXT_FORMAT.TXT_BOLD_ON;
const B0 = COMMANDS.TEXT_FORMAT.TXT_BOLD_OFF;
// Double-width flags (some builds have these; if not, they no-op)
const W2_ON = (COMMANDS.TEXT_FORMAT as any).TXT_2WIDTH_ON || "";
const W2_OFF = (COMMANDS.TEXT_FORMAT as any).TXT_2WIDTH_OFF || "";

// Remove any currency markers or stray decode artifacts
function stripCurrency(s: string) {
  return (s ?? "").replace(/[£\u00A3Â]/g, "").trim();
}

// Fixed-width left/right line (justify-between)
function lr(label: string, value: string, width = WIDTH) {
  const l = stripCurrency(label);
  const v = stripCurrency(value);
  const maxLeft = Math.max(0, width - v.length - 1);
  const L = l.length > maxLeft ? l.slice(0, maxLeft) : l;
  const spaces = Math.max(1, width - L.length - v.length);
  return L + " ".repeat(spaces) + v;
}

export async function printSummary58mm(opts: {
  title: string;
  when: string;
  rows: Row[]; // printed in this exact order
  totals: Row[]; // e.g. ["TOTAL ORDERS","12"]
}) {
  await BLEPrinter.init();

  // Build the whole ticket in one buffer (prevents BLE reordering)
  let out = "";

  // Title (center + bold + double-width), then Date (center + bold)
  out += `${CT}${B1}${W2_ON}${opts.title}\n${W2_OFF}${B0}`;
  out += `${CT}${B1}${opts.when}\n${B0}`;

  // Spacer + divider
  out += `\n${LT}${"-".repeat(WIDTH)}\n`;

  // Rows:
  //   - normal by default
  //   - ONLY a label that is exactly "Total" (case-insensitive) is bold
  for (const [label, value] of opts.rows) {
    const isTotalExact = /^total\s*$/i.test(label);
    if (isTotalExact) out += B1;
    out += `\n${LT}${lr(label, value)}\n`;
    if (isTotalExact) out += B0;
  }

  // Divider
  out += `${LT}${"-".repeat(WIDTH)}\n`;

  // Totals (ONLY "TOTAL ORDERS" bold)
  for (const [label, value] of opts.totals) {
    const isTotalOrders = /total\s*orders/i.test(label);
    if (isTotalOrders) out += B1;
    out += `${LT}${lr(label, value)}\n`;
    if (isTotalOrders) out += B0;
  }

  // A little space before Thank you, then Thank you centered + extra bottom space
  out += `${CT}\n\n`;
  out += `${CT}Thank you\n\n\n\n\n`;

  await BLEPrinter.printText(out);
}
