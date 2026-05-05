// src/services/printerBle.ts
import { BLEPrinter } from "@haroldtran/react-native-thermal-printer";
import {
  getPreferredDevice,
  listPaired,
  setPreferredDevice,
} from "@/services/printer";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function ensureBleConnected() {
  await BLEPrinter.init();

  let addr = await getPreferredDevice();
  if (!addr) {
    const devices = await BLEPrinter.getDeviceList();
    const mapped = (devices || []).map((d: any) => ({
      name: d.device_name ?? d.name ?? "Printer",
      address: d.inner_mac_address ?? d.macAddress ?? d.address,
    }));
    const guess =
      mapped.find((d) => /vbtprinter|pos|printer/i.test(d.name)) || mapped[0];
    if (!guess) throw new Error("No paired printers found");
    addr = guess.address;
    await setPreferredDevice(addr);
  }

  await BLEPrinter.connectPrinter(addr);
  await sleep(120);
}
