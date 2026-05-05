import { ensureBleConnected } from "@/services/printerBle";
import { printOrder58mm } from "@/services/printOrder";
import { printSummary58mm } from "@/services/printSummary";

export type OrderReceiptPayload = Parameters<typeof printOrder58mm>[0];
export type SummaryReceiptPayload = Parameters<typeof printSummary58mm>[0];

type PrintOptions = {
  copies?: number;
};

async function preparePrinter() {
  // Temporary adapter for the copied app. Network printer setup will replace this.
  await ensureBleConnected();
}

export async function printOrderReceipt(
  payload: OrderReceiptPayload,
  options: PrintOptions = {},
) {
  const copies = Math.max(1, options.copies ?? 1);

  await preparePrinter();
  for (let i = 0; i < copies; i += 1) {
    await printOrder58mm(payload);
  }
}

export async function printSalesSummary(payload: SummaryReceiptPayload) {
  await preparePrinter();
  await printSummary58mm(payload);
}
