// src/services/printer.ts
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  BLEPrinter,
  COMMANDS,
  ColumnAlignment,
} from "@haroldtran/react-native-thermal-printer";

const KEY = "mn.printer.device";

type Align = "LEFT" | "CENTER" | "RIGHT";
type TextOpts = {
  align?: Align;
  widthtimes?: 0 | 1 | 2; // 0=normal, 1=double width
  heigthtimes?: 0 | 1 | 2; // 0=normal, 1=double height
  fonttype?: 0 | 1; // 0=A, 1=B
  encoding?: string; // CP1252/CP858/etc (kept for API compat)
  codepage?: number; // (kept for API compat)
};

export type PrintResult = { ok: true } | { ok: false; error: string };

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// ---------- Device selection ----------
export async function setPreferredDevice(address: string) {
  await AsyncStorage.setItem(KEY, address);
}
export async function getPreferredDevice() {
  return AsyncStorage.getItem(KEY);
}

export async function listPaired(): Promise<
  Array<{ name: string; address: string }>
> {
  await BLEPrinter.init();
  const devices = await BLEPrinter.getDeviceList();
  return (devices || []).map((d: any) => ({
    name: d.device_name ?? d.name ?? "Printer",
    address: d.inner_mac_address ?? d.macAddress ?? d.address,
  }));
}

// ---------- Low-level helpers ----------
async function connect(address: string) {
  await BLEPrinter.init();
  try {
    await BLEPrinter.connectPrinter(address);
  } catch {
    // retry once
    await BLEPrinter.connectPrinter(address);
  }
  await sleep(120);
}

async function ensureConnected(): Promise<string> {
  let addr = await getPreferredDevice();
  if (!addr) {
    const list = await listPaired();
    const guess =
      list.find((d) => /vbtprinter|pos|printer/i.test(d.name)) || list[0];
    if (!guess) throw new Error("No paired printers found");
    addr = guess.address;
    await setPreferredDevice(addr);
  }
  await connect(addr);
  return addr;
}

// ---------- Text printing (simple) ----------
async function printTextLine(s: string, o: TextOpts = {}) {
  // Map our Align to ESC/POS align commands
  const CT = COMMANDS.TEXT_FORMAT.TXT_ALIGN_CT;
  const LT = COMMANDS.TEXT_FORMAT.TXT_ALIGN_LT;
  const RT = COMMANDS.TEXT_FORMAT.TXT_ALIGN_RT;
  const alignCmd = o.align === "CENTER" ? CT : o.align === "RIGHT" ? RT : LT;

  // Bold is not a real option here; use width/height when needed at the call site or COMMANDS.* if required.
  const sizeCmd: string[] = [];
  if ((o.widthtimes ?? 0) > 0 || (o.heigthtimes ?? 0) > 0) {
    // Many firmwares accept GS ! n via COMMANDS, but this lib exposes width/height through printText params.
    // Since printText doesn’t accept width/height directly, we lean on columns or just send plain text.
    // For simple lines, just use align command prefix.
  }

  await BLEPrinter.printText(`${alignCmd}${s}\n`);
}

// Keep API-compat function from old code
export async function printLines(
  lines: string[],
  cut = true,
): Promise<PrintResult> {
  try {
    await ensureConnected();
    for (const line of lines) {
      await BLEPrinter.printText(line + "\n");
    }
    if (cut) {
      await BLEPrinter.printText("\n\n\n");
    }
    return { ok: true };
  } catch (e: any) {
    return { ok: false, error: e?.message ?? "bt-print-failed" };
  }
}

export async function printMarkup(markup: string): Promise<PrintResult> {
  try {
    await ensureConnected();
    await BLEPrinter.printText(markup);
    await BLEPrinter.printText("\n\n");
    return { ok: true };
  } catch (e: any) {
    return { ok: false, error: e?.message ?? "bt-print-failed" };
  }
}

// ---------- Column helpers (justify-between) ----------
const WIDTH = 30; // divider width for 58mm
const ROW_W = [22, 8] as const;
const ROW_A = [ColumnAlignment.LEFT, ColumnAlignment.RIGHT] as const;

/**
 * Replacement for your old printSummary58mmSmart (keeps the name).
 * Uses true ESC/POS align + bold via COMMANDS with this library.
 */
export async function printSummary58mmSmart(opts: {
  title?: string;
  when: string;
  rows: Array<[string, string]>;
  totals: Array<[string, string]>;
  preferCodepage?: "CP1252" | "CP858" | "CP850" | "CP437"; // kept for API compat
  preset?: {
    heigthtimes?: 0 | 1 | 2;
    widthtimes?: 0 | 1 | 2;
    fonttype?: 0 | 1;
  };
}): Promise<PrintResult> {
  try {
    await ensureConnected();

    const CT = COMMANDS.TEXT_FORMAT.TXT_ALIGN_CT;
    const LT = COMMANDS.TEXT_FORMAT.TXT_ALIGN_LT;
    const B1 = COMMANDS.TEXT_FORMAT.TXT_BOLD_ON;
    const B0 = COMMANDS.TEXT_FORMAT.TXT_BOLD_OFF;

    // Header
    if (opts.title && opts.title.trim()) {
      await BLEPrinter.printText(`${CT}${B1}${opts.title}\n${B0}`);
    }
    await BLEPrinter.printText(`${CT}${B1}${opts.when}\n${B0}`);
    await BLEPrinter.printText(`\n${LT}${"-".repeat(WIDTH)}\n`);

    // Body rows (only “Total Card” bold)
    for (const [l, r] of opts.rows) {
      const styles = /total\s*card/i.test(l) ? [B1, B1] : ["", ""];
      await BLEPrinter.printColumnsText(
        [l, r],
        ROW_W as any,
        ROW_A as any,
        styles,
      );
      if (styles[0]) await BLEPrinter.printText(B0);
    }

    // Divider
    await BLEPrinter.printText(`${LT}${"-".repeat(WIDTH)}\n`);

    // Totals (only “TOTAL ORDERS” bold)
    for (const [l, r] of opts.totals) {
      const styles = /total\s*orders/i.test(l) ? [B1, B1] : ["", ""];
      await BLEPrinter.printColumnsText(
        [l, r],
        ROW_W as any,
        ROW_A as any,
        styles,
      );
      if (styles[0]) await BLEPrinter.printText(B0);
    }

    // Thank you + tear
    await BLEPrinter.printText(`${CT}Thank you\n\n`);
    return { ok: true };
  } catch (e: any) {
    return { ok: false, error: e?.message ?? "bt-print-failed" };
  }
}
