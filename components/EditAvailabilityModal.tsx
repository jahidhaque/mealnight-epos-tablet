import React, { useEffect, useMemo, useRef, useState } from "react";
import { Modal, View, Text, Pressable, Platform, ScrollView, Switch } from "react-native";
import { Controller, useForm } from "react-hook-form";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { Picker } from "@react-native-picker/picker";

type Availability = "available" | "unavailable";
type StatusFormValue = "" | Availability;
type OptionChoice = { name: string; price?: string; unavailable?: boolean | string | number };

type OptionGroup = {
    name?: string;
    options: OptionChoice[];
    optionFor: string;
    front?: boolean;
    required?: boolean;
    multiple?: boolean;
};

type ItemShapeLoose = {
    option_json?: string | null;
    item?: { option_json?: string | null }; // some items nest it
    name?: string;
};


export type EditTarget =
    | { kind: "item"; item: ItemShapeLoose; sectionIndex: number; itemIndex: number }
    | { kind: "section"; section: any; sectionIndex: number };

export interface EditAvailabilityModalProps {
    visible: boolean;
    title: string;
    target: EditTarget | null;
    defaultStatus?: StatusFormValue; // "" => placeholder
    onClose: () => void;
    onSave: (nextTarget: EditTarget, status: Availability) => Promise<void> | void;
}


/* ----------------- helpers ----------------- */


function getRawOptionJsonFromTarget(t: EditTarget | null): unknown {
  if (!t || t.kind !== "item") return null;
  // prefer direct option_json, fall back to nested
  if (t.item && typeof (t.item as any).option_json !== "undefined") {
    return (t.item as any).option_json;
  }
  if ((t.item as any)?.item && typeof (t.item as any).item.option_json !== "undefined") {
    return (t.item as any).item.option_json;
  }
  return null;
}

/** Stable-ish fingerprint so we can detect actual content changes */
function optionJsonFingerprint(raw: unknown): string {
  if (typeof raw === "string") return raw; // already a string blob
  if (raw == null) return "null";
  try {
    return JSON.stringify(raw);
  } catch {
    return String(raw);
  }
}


// normalize mixed types to a clean boolean-or-absent
const toBool = (v: any): boolean =>
  v === true || v === 1 || v === "1" || v === "true";

function getCurrentAvailabilityFromTarget(t: EditTarget | null): Availability | null {
  if (!t) return null;
  const src: any = t.kind === "item" ? t.item : t.section;
  const val =
    src?.is_available ?? src?.available ?? src?.item?.is_available ?? src?.item?.available;
  if (val === 1 || val === true) return "available";
  if (val === 0 || val === false) return "unavailable";
  return null;
}

/**
 * Parse option_json robustly:
 * - Handles already-parsed arrays
 * - Handles single-encoded strings (JSON array in a string)
 * - Handles double-encoded strings (string of a string of array)
 * Tries up to 3 passes to unwrap into an array.
 */
function parseOptionJsonFlexible(raw: unknown): OptionGroup[] {
  let value: any = raw;

  // If the DB sends the array already, return it
  if (Array.isArray(value)) return value as OptionGroup[];

  // Up to 3 attempts to unwrap strings
  for (let i = 0; i < 3; i++) {
    if (typeof value === "string") {
      try {
        value = JSON.parse(value);
        if (Array.isArray(value)) return value as OptionGroup[];
        // if it parsed to another string, loop will try again
        continue;
      } catch {
        break; // not JSON, bail
      }
    } else {
      break; // not a string, stop
    }
  }

  // Not parseable to an array
  return [];
}


function safeParseOptionJson(raw: string | null | undefined): OptionGroup[] {
    if (!raw) return [];
    try {
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? (parsed as OptionGroup[]) : [];
    } catch {
        return [];
    }
}

function readOptionJsonFromTarget(t: EditTarget | null): OptionGroup[] {
  if (!t || t.kind !== "item") return [];
  const raw =
    t.item?.option_json != null
      ? t.item.option_json
      : t.item?.item?.option_json != null
        ? t.item.item.option_json
        : null;

  const groups = parseOptionJsonFlexible(raw);
  return normalizeOptionGroups(groups);
}

function writeOptionJsonToTarget(t: EditTarget, groups: OptionGroup[]): EditTarget {
    if (t.kind !== "item") return t;
    const json = JSON.stringify(groups);
    const clone: EditTarget =
        t.kind === "item"
            ? {
                kind: "item",
                sectionIndex: t.sectionIndex,
                itemIndex: t.itemIndex,
                item: JSON.parse(JSON.stringify(t.item)),
            }
            : t;
    if ("item" in clone && clone.kind === "item") {
        if (clone.item && Object.prototype.hasOwnProperty.call(clone.item, "option_json")) {
            clone.item.option_json = json;
        } else if (clone.item?.item) {
            clone.item.item.option_json = json;
        }
    }
    return clone;
}
function buildInitialUnavailableMap(groups: OptionGroup[]) {
    const map: Record<string, boolean> = {};
    groups.forEach((g, gi) =>
        g.options.forEach((o, oi) => {
            map[`${gi}-${oi}`] = !!o.unavailable;
        })
    );
    return map;
}


function normalizeOptionGroups(groups: OptionGroup[]): OptionGroup[] {
  return groups.map((g) => ({
    ...g,
    options: g.options.map((o) => {
      if (!Object.prototype.hasOwnProperty.call(o, "unavailable")) return o;
      const val = toBool((o as any).unavailable);
      if (val) return { ...o, unavailable: true };
      const { unavailable, ...rest } = o as any; // remove key entirely when falsey
      return rest;
    }),
  }));
}


/* ------------------------------------------- */

export default function EditAvailabilityModal({
                                                  visible,
                                                  title,
                                                  target,
                                                  defaultStatus = "",
                                                  onClose,
                                                  onSave,
                                              }: EditAvailabilityModalProps) {
    const {
        control,
        handleSubmit,
        watch,
        reset,
        formState: { isSubmitting },
    } = useForm<{ status: StatusFormValue }>({
        defaultValues: { status: "" },
        mode: "onChange",
    });

    const [groups, setGroups] = useState<OptionGroup[]>([]);

    // Derive a fingerprint for the incoming option_json so we know when it actually changed
    const incomingRaw = getRawOptionJsonFromTarget(target ?? null);
    const incomingFp = useMemo(() => optionJsonFingerprint(incomingRaw), [incomingRaw]);


  const initialGroupsJsonRef = useRef<string>("");
    const initialFlagMapRef = useRef<Record<string, boolean>>({});

    // Seed on open
    useEffect(() => {
      if (!visible) return;

      // reset dropdown to placeholder (or defaultStatus)
      reset({ status: defaultStatus ?? "" });

      // robust parse + normalize from the latest payload
      const normalized = readOptionJsonFromTarget(target ?? null);
      setGroups(normalized);

      // snapshots for dirty detection
      initialGroupsJsonRef.current = JSON.stringify(normalized);
      initialFlagMapRef.current = buildInitialUnavailableMap(normalized);
    }, [visible, defaultStatus, target, reset, incomingFp]);



  const status = watch("status");
    const statusChosen = status === "available" || status === "unavailable";

    const hasOptions = target?.kind === "item" && groups.length > 0;

    // Dirty detection for option changes (any change vs initial snapshot)
    const hasOptionChanges = useMemo(() => {
        if (!hasOptions) return false;
        return JSON.stringify(groups) !== initialGroupsJsonRef.current;
    }, [groups, hasOptions]);

    // canSave rules:
    // - sections or items WITHOUT options => require dropdown selection
    // - items WITH options => allow Save if dropdown chosen OR options changed
    const canSave = !isSubmitting && (statusChosen || (hasOptions && hasOptionChanges));

    const toggleOptionUnavailable = (gi: number, oi: number, nextVal: boolean) => {
        setGroups((prev) => {
            const next = prev.map((g) => ({ ...g, options: g.options.map((o) => ({ ...o })) }));
            const opt = next[gi]?.options?.[oi];
            if (!opt) return prev;
            if (nextVal) {
                opt.unavailable = true;
            } else {
                delete opt.unavailable; // remove key entirely
            }
            return next;
        });
    };

    const submit = handleSubmit(async (data) => {
        let nextTarget = target!;
        if (target?.kind === "item") {
            nextTarget = writeOptionJsonToTarget(target, groups);
        }

        // compute effective status if user didn't choose
        const chosenStatus =
            data.status === "available" || data.status === "unavailable"
                ? (data.status as Availability)
                : (getCurrentAvailabilityFromTarget(target) ?? "available");

        await onSave(nextTarget, chosenStatus);
        reset({ status: "" });
        onClose();
    });

    return (
        <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
            <View className="flex-1 justify-end bg-black/40">
                <View key={`${target?.kind === "item" ? ( (target?.item as any)?.id ?? (target as any)?.item?.item?.id ?? "no-id") : (target as any)?.section?.id ?? "section" }-${incomingFp}`}
                      className="bg-white rounded-t-2xl p-4 max-h-[85%]">
                    {/* Header */}
                    <View className="flex-row items-center justify-between mb-3">
                        <Text className="text-lg font-semibold text-slate-900">{title}</Text>
                        <Pressable onPress={onClose} className="p-2 rounded-xl" disabled={isSubmitting}>
                            <MaterialIcons name="close" size={22} />
                        </Pressable>
                    </View>

                    {/* Status */}
                    <View className="mb-4">
                        <Text className="text-xs text-slate-600 mb-1">Status</Text>
                        <View
                            className="border border-slate-300 rounded-xl overflow-hidden"
                            style={Platform.select({ android: { height: 48 } })}
                        >
                            <Controller
                                control={control}
                                name="status"
                                render={({ field: { value, onChange } }) => (
                                    <Picker
                                        selectedValue={value}
                                        onValueChange={(val) => onChange(val as StatusFormValue)}
                                        dropdownIconColor={"#0f172a"}
                                    >
                                        <Picker.Item label="Select an option" value="" />
                                        <Picker.Item label="Available" value="available" />
                                        <Picker.Item label="Unavailable" value="unavailable" />
                                    </Picker>
                                )}
                            />
                        </View>
                    </View>

                    {/* Options (only for items with option_json) */}
                    {target?.kind === "item" && hasOptions && (
                        <ScrollView className="mb-4" contentContainerStyle={{ paddingBottom: 8 }}>
                            {groups.map((g, gi) => (
                                <View key={`${g.optionFor}-${gi}`} className="mb-3">
                                    <Text className="text-sm font-semibold text-slate-800 mb-2 capitalize">
                                        {g.optionFor}
                                    </Text>

                                    <View className="rounded-xl border border-slate-200 overflow-hidden">
                                        {g.options.map((o, oi) => {
                                            const currentUnavailable = !!o.unavailable;
                                            const initialUnavailable =
                                                initialFlagMapRef.current[`${gi}-${oi}`] ?? false;
                                            const isDirty = currentUnavailable !== initialUnavailable;
                                            const showPrice =
                                                o.price != null && String(o.price).trim().length > 0;

                                            return (
                                                <View
                                                    key={`${o.name}-${oi}`}
                                                    className="flex-row items-center justify-between px-3 py-3 bg-white"
                                                    style={{
                                                        borderBottomWidth: oi < g.options.length - 1 ? 1 : 0,
                                                        borderBottomColor: "#e5e7eb",
                                                    }}
                                                >
                                                    <View className="flex-1 pr-3">
                                                        <Text
                                                            className={`text-[13px] ${
                                                                currentUnavailable
                                                                    ? "text-slate-400 line-through"
                                                                    : "text-slate-900"
                                                            }`}
                                                        >
                                                            {o.name}
                                                            {showPrice ? `  £${o.price}` : ""}
                                                        </Text>

                                                        {isDirty && (
                                                            <View className="mt-1 self-start px-2 py-0.5 rounded-full bg-amber-100">
                                                                <Text className="text-[10px] text-amber-800">Pending</Text>
                                                            </View>
                                                        )}
                                                    </View>

                                                    {/* Clearer control: a Switch with label */}
                                                    <View className="flex-row items-center gap-x-2">
                                                        <Text className="text-[12px] text-slate-700">Unavailable</Text>
                                                        <Switch
                                                            value={currentUnavailable}              // stays ON if "unavailable": true
                                                            onValueChange={(val) => toggleOptionUnavailable(gi, oi, val)}
                                                            trackColor={{ false: "#cbd5e1", true: "#16a34a" }}
                                                            thumbColor={"#ffffff"}
                                                        />

                                                    </View>
                                                </View>
                                            );
                                        })}
                                    </View>
                                </View>
                            ))}
                        </ScrollView>
                    )}

                    {/* Actions */}
                    <Pressable
                        onPress={submit}
                        disabled={!canSave}
                        className={`h-12 rounded-xl items-center justify-center ${
                            canSave ? "bg-slate-900" : "bg-slate-400"
                        }`}
                    >
                        <Text className="text-white font-semibold">
                            {isSubmitting ? "Saving..." : "Save"}
                        </Text>
                    </Pressable>

                    <View className="h-6" />
                </View>
            </View>
        </Modal>
    );
}
