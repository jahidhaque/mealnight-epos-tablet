/*
|----------------------------------------------------
| custom print function
|----------------------------------------------------
*/

import { requireNativeModule } from "expo-modules-core";
import { Platform } from "react-native";
const customPrintModule = requireNativeModule("ExpoPrint");

let isPrinting = false;

export async function printAsync(options) {
  if (Platform.OS === "web") {
    return await customPrintModule.print(options);
  }
  if (
    !options.uri &&
    !options.html &&
    Platform.OS === "ios" &&
    !options.markupFormatterIOS
  ) {
    throw new Error("Must provide either html or uri to print");
  }
  if (options.uri && options.html) {
    throw new Error(
      "Must provide exactly one of html and uri but both were specified",
    );
  }
  if (options.markupFormatterIOS !== undefined) {
    console.warn(
      "The markupFormatterIOS option is deprecated. Use useMarkupFormatter instead.",
    );
  }
  if (isPrinting) {
    throw new Error("Another print request is already in progress");
  }

  isPrinting = true;

  try {
    const timeoutPromise = new Promise((_, reject) => {
      setTimeout(() => {
        reject(new Error("Print operation timed out"));
      }, 10000); // can make the timeout dynamic
    });
    const printPromise = customPrintModule.print(options);
    return await Promise.race([printPromise, timeoutPromise]);
    // return await ExponentPrint.print(options);
  } finally {
    isPrinting = false;
  }
}
