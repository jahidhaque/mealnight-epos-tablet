import { useRef, useState, useCallback, useMemo } from "react";
import {
  View,
  Text,
  SectionList,
  Pressable,
  Image,
  SectionListRenderItemInfo,
} from "react-native";
import { useUserStore } from "@/store/userStore";
import { transformData, formatString } from "@/util/global";
import { useSharedValue, withTiming } from "react-native-reanimated";
import { useHeaderHeight } from "@react-navigation/elements";
import sectionListGetItemLayout from "react-native-section-list-get-item-layout";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import TakeawayHeader from "@/components/takeaway-header";
import { config } from "@/config";
import React from "react";
import EditAvailabilityModal, {
  EditTarget,
} from "@/components/EditAvailabilityModal";
import { toggleMenuItem, updateMenuItem } from "@/util/fetcher";
import { showSuccess, showError } from "@/util/toast";

type Availability = "available" | "unavailable";

type EditTargetType =
  | {
      kind: "item";
      item: any;
      sectionIndex: number;
      itemIndex: number;
    }
  | {
      kind: "section";
      section: any;
      sectionIndex: number;
    };

const RenderSectionItem = React.memo(
  ({
    item,
    onEdit,
    sectionIndex,
    itemIndex,
  }: {
    item: any;
    onEdit: (t: EditTargetType) => void;
    sectionIndex: number;
    itemIndex: number;
  }) => {
    return (
      <Pressable className="py-6 px-4 relative">
        <View className="w-full flex-row justify-between items-start">
          <View className="w-9/12 flex flex-col justify-center items-start pr-6">
            <Text className="font-semibold text-sm text-slate-900 capitalize">
              {item.name} &pound;{item.price}
            </Text>
            {item.description && (
              <Text
                numberOfLines={1}
                ellipsizeMode="tail"
                className="text-xs text-slate-950"
              >
                {item.description}
              </Text>
            )}
          </View>

          {/* Right side image (if present) */}
          {item.image && (
            <View className="w-3/12 p-2 flex justify-center items-center">
              <Image
                source={{ uri: item.image }}
                style={{ width: 90, height: 60 }}
                resizeMode="cover"
              />
            </View>
          )}
        </View>

        {/* Edit button in top-right of the item row */}
        <Pressable
          onPress={() =>
            onEdit({
              kind: "item",
              item,
              title: item.name ?? "Edit item",
              status: (item.available
                ? "available"
                : "unavailable") as Availability,
              sectionIndex,
              itemIndex,
              id: item.id,
            })
          }
          className="absolute right-3 top-3 p-2 rounded-full bg-white/80"
          hitSlop={8}
        >
          <MaterialIcons name="edit" size={18} color="#0f172a" />
        </Pressable>
      </Pressable>
    );
  },
);

export default function Menu() {
  const store = useUserStore();
  const token = useUserStore((state) => state.token);
  const menu = store.menu;
  const account = store.account;
  // @ts-ignore
  const alias = account[0].alias;
  // @ts-ignore
  const name = account[0].name;
  // @ts-ignore
  const takeawayId = account[0].id;

  const foodTypeImage = `${config.assets.IMAGE_HOST}/${alias}/food-type.png`;
  const profileImageUrl = `${config.assets.IMAGE_HOST}/${alias}/profile.png`;

  const formattedSections = useMemo(() => transformData(menu), [menu]);

  const [showScrollToTop, setShowScrollToTop] = useState(false);
  const headerHeight = useHeaderHeight();
  const animatedOpacity = useSharedValue(0);
  const sectionListRef = useRef<SectionList>(null);

  // Modal state
  const [modalVisible, setModalVisible] = useState(false);
  const [editingTarget, setEditingTarget] = useState<EditTarget | null>(null);

  const openEdit = useCallback(async (target: EditTarget) => {
    setEditingTarget(target);
    setModalVisible(true);
  }, []);

  const closeModal = useCallback(() => {
    setModalVisible(false);
    // keep editingTarget so default value stays if they reopen quickly; clear if you prefer
  }, []);

  // Mock API call
  const handleSave = useCallback(
    async (nextTarget: EditTarget, status: "available" | "unavailable") => {
      console.log("hhh", nextTarget);
      if (!nextTarget) return;

      const label =
        nextTarget.kind === "item"
          ? (nextTarget.item?.name ?? "Item")
          : formatString(nextTarget.section?.title ?? "Section");
      const itemId =
        nextTarget.kind === "section"
          ? nextTarget.section.id
          : nextTarget.item.id;

      try {
        if (nextTarget.kind === "item") {
          const payload = {
            name: nextTarget.item.name,
            description: nextTarget.item.description || null,
            price: nextTarget.item.price,
            option_json: nextTarget.item.option_json || null,
            weight: nextTarget.item.weight,
          };

          updateMenuItem(token | "", takeawayId, itemId, payload)
            .then((res) => {
              store.setMenu(res.data);
              showSuccess("Saved", `${label} marked ${status}.`);
            })
            .catch((err) => {
              showError("Update failed", err?.message ?? "Please try again.");
            });

          showSuccess("Saved", `${label} marked ${status}.`);
        } else {
          const fullSection = nextTarget.section;
          const nextAvailable = status === "available";
          const { id } = fullSection;

          toggleMenuItem(token, takeawayId, id, nextAvailable)
            .then((res) => {
              if (res?.data) {
                store.setMenu(res.data);
                showSuccess("Saved", `${label} marked ${status}.`);
              }
            })
            .catch((err) => {
              showError("Update failed", err?.message ?? "Please try again.");
            });
        }
      } catch (err: any) {
        showError("Update failed", err?.message ?? "Please try again.");
      }
    },
    [store, token, takeawayId],
  );

  const onScroll = useCallback(
    (event: any) => {
      const y = event.nativeEvent.contentOffset.y;
      animatedOpacity.value = withTiming(y > headerHeight ? 1 : 0);
      setShowScrollToTop(y > 200);
    },
    [headerHeight],
  );

  const _getItemLayout = sectionListGetItemLayout({
    getItemHeight: () => 80,
    getSeparatorHeight: () => 0,
    getSectionHeaderHeight: () => 30,
    getSectionFooterHeight: () => 0,
  });

  const onScrollToIndexFailed = (info: {
    index: number;
    highestMeasuredFrameIndex: number;
    averageItemLength: number;
  }) => {
    const offset = info.averageItemLength * info.index;
    sectionListRef.current
      ?.getScrollResponder()
      ?.scrollTo({ x: 0, y: offset, animated: false });
  };

  const renderSectionHeader = useCallback(
    ({ section }: any) => {
      const { title, description, index } = section;
      return (
        <View>
          {index === 0 && (
            <View className="bg-white">
              <TakeawayHeader
                name={name}
                foodTypeImage={foodTypeImage}
                profileImageUrl={profileImageUrl}
              />
            </View>
          )}

          {/* Header row with title + edit button */}
          <View className="px-4 py-3 bg-slate-100">
            <View className="flex-row items-center justify-between">
              <View className="flex-1 pr-3">
                <Text className="font-semibold text-lg capitalize text-slate-900">
                  {formatString(title)}
                </Text>
                {description && (
                  <Text className="text-sm text-slate-900">{description}</Text>
                )}
              </View>

              <Pressable
                onPress={() =>
                  openEdit({
                    kind: "section",
                    section,
                    title: `Edit ${formatString(title)}`,
                    status: "available", // adjust if you carry section availability
                    sectionIndex: index,
                  })
                }
                className="p-2 rounded-full bg-white"
                hitSlop={6}
              >
                <MaterialIcons name="edit" size={20} color="#0f172a" />
              </Pressable>
            </View>
          </View>
        </View>
      );
    },
    [name, foodTypeImage, profileImageUrl, openEdit],
  );

  return (
    <>
      <SectionList
        ref={sectionListRef}
        sections={formattedSections}
        keyExtractor={(_, index) => index.toString()}
        renderItem={({
          item,
          section,
          index,
        }: SectionListRenderItemInfo<any>) => (
          <RenderSectionItem
            item={item}
            sectionIndex={item.parent_item_id ? section.index : 0}
            itemIndex={index}
            onEdit={(t) => {
              setEditingTarget(t);
              setModalVisible(true);
            }}
          />
        )}
        renderSectionHeader={renderSectionHeader}
        onScroll={onScroll}
        getItemLayout={_getItemLayout}
        onScrollToIndexFailed={onScrollToIndexFailed}
        initialNumToRender={15}
        maxToRenderPerBatch={20}
        windowSize={10}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 50 }}
        ItemSeparatorComponent={() => (
          <View style={{ height: 1, backgroundColor: "#cdcdcd" }} />
        )}
        SectionSeparatorComponent={() => (
          <View style={{ height: 1, backgroundColor: "#cdcdcd" }} />
        )}
      />

      {/* Modal */}
      <EditAvailabilityModal
        visible={modalVisible}
        title={
          editingTarget?.kind === "item"
            ? `Edit ${editingTarget.item?.name ?? "item"}`
            : `Edit ${formatString(editingTarget?.section?.title ?? "section")}`
        }
        target={editingTarget}
        defaultStatus="" // start on “Select an option”
        onClose={closeModal}
        onSave={handleSave}
      />
    </>
  );
}
