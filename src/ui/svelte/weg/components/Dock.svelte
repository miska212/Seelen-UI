<script lang="ts">
  import { invoke, SeelenCommand } from "@seelen-ui/lib";
  import { type PluginId, SeelenWegMode, type WegItem, WegPinnedItemsVisibility } from "@seelen-ui/lib/types";
  import { DragDropProvider, DragOverlay } from "@dnd-kit/svelte";
  import { move } from "@dnd-kit/helpers";
  import { onDestroy } from "svelte";
  import { BackgroundByLayers } from "libs/ui/svelte/components/BackgroundByLayers";
  import { Icon } from "libs/ui/svelte/components/Icon";
  import type { IconName } from "libs/ui/icons";
  import { getResourceText } from "libs/ui/react/utils/index.ts";
  import { locale, t } from "../i18n/index.ts";
  import { dockState, dockStateActions, listToGroups } from "../state/items.svelte.ts";
  import { plugins } from "../state/getters.svelte.ts";
  import { settingsState } from "../state/settings.svelte.ts";
  import { systemState } from "../state/system.svelte.ts";
  import { getWindowsForItem, windowsState } from "../state/windows.svelte.ts";
  import { dockShouldBeHidden, setDockIsDraggingItem } from "../state/hidden.svelte.ts";
  import { customizeState, WEG_CUSTOMIZE_REMOVE_ZONE_ID, WEG_PALETTE_PREFIX } from "../state/customize.svelte.ts";
  import { getSeelenWegMenu } from "../dockMenu.ts";
  import { createDragDropManager } from "libs/ui/dnd.ts";
  import type { SwItem } from "../types.ts";
  import DockItemsGroup from "./DockItemsGroup.svelte";
  import WegItemSwitch from "./WegItemSwitch.svelte";
  import CustomizeOverlay from "./CustomizeOverlay.svelte";

  // Workaround for https://github.com/clauderic/dnd-kit/issues/2112
  const manager = createDragDropManager();
  onDestroy(() => manager.destroy());

  const settings = $derived(settingsState.value as any);
  const isHorizontal = $derived(settings?.position === "Top" || settings?.position === "Bottom");

  function isItemVisible(item: SwItem): boolean {
    const pinnedVisibility = settings?.pinnedItemsVisibility as WegPinnedItemsVisibility;
    const monitor = systemState.currentMonitor;
    const showPinned = pinnedVisibility === WegPinnedItemsVisibility.Always || monitor.isPrimary;

    if (item.type !== "AppOrFile") {
      return showPinned;
    }
    if (item.pinned && showPinned) {
      return true;
    }
    return getWindowsForItem(item as any, windowsState.dockWindows).length > 0;
  }

  // splits the flat items array (left..., left-separator, center..., right-separator, ...right)
  // into their three groups, same as the toolbar does
  const groupedItems = $derived(listToGroups(dockState.items, true));
  const visibleGroupedItems = $derived.by(() => ({
    left: groupedItems.left.filter(isItemVisible),
    center: groupedItems.center.filter(isItemVisible),
    right: groupedItems.right.filter(isItemVisible),
  }));

  const isEmpty = $derived(
    [
      ...visibleGroupedItems.left,
      ...visibleGroupedItems.center,
      ...visibleGroupedItems.right,
    ].filter((c) => c.type !== "Separator").length === 0,
  );

  const itemIndexById = $derived.by(() => {
    const map = new Map<string, number>();
    dockState.items.forEach((item, i) => map.set(item.id, i));
    return map;
  });

  function onContextMenu(e: MouseEvent) {
    const alignX = settingsState.popupAlignX;
    const alignY = settingsState.popupAlignY;
    const cursor = { x: e.clientX, y: e.clientY };
    invoke(SeelenCommand.TriggerContextMenu, {
      menu: { ...getSeelenWegMenu($t, cursor), alignX, alignY },
      forwardTo: null,
    });
  }

  const GROUP_PREFIX = "group::";

  function isPaletteId(id: unknown): id is string {
    return typeof id === "string" && id.startsWith(WEG_PALETTE_PREFIX);
  }

  function isGroupId(id: unknown): id is string {
    return typeof id === "string" && id.startsWith(GROUP_PREFIX);
  }

  function isBarItemId(id: unknown): id is string {
    return typeof id === "string" &&
      !isPaletteId(id) &&
      !isGroupId(id) &&
      id !== WEG_CUSTOMIZE_REMOVE_ZONE_ID;
  }

  function buildItemFromPaletteId(paletteId: string): WegItem | null {
    const rest = paletteId.slice(WEG_PALETTE_PREFIX.length);
    if (rest === "separator") {
      return { id: crypto.randomUUID(), type: "Separator" };
    }
    if (rest === "media") {
      return { id: crypto.randomUUID(), type: "Media" };
    }
    if (rest.startsWith("plugin::")) {
      const plugin = rest.slice("plugin::".length) as PluginId;
      return { id: crypto.randomUUID(), type: "Plugin", plugin };
    }
    return null;
  }

  function resolveOverlayPalette(sourceId: string) {
    if (!isPaletteId(sourceId)) return null;
    const rest = sourceId.slice(WEG_PALETTE_PREFIX.length);
    if (rest === "separator") {
      return { label: $t("taskbar_menu.add_separator"), icon: "CgBorderStyleSolid" };
    }
    if (rest === "media") {
      return { label: $t("taskbar_menu.media"), icon: "PiMusicNotesPlusFill" };
    }
    if (rest.startsWith("plugin::")) {
      const pluginId = rest.slice("plugin::".length) as PluginId;
      const plugin = plugins.value.find((p) => p.id === pluginId);
      if (!plugin) return null;
      return {
        label: getResourceText(plugin.metadata.displayName, locale.value),
        icon: plugin.icon,
      };
    }
    return null;
  }

  function handleDragOver(event: any) {
    const sourceId = event?.operation?.source?.id;
    const targetId = event?.operation?.target?.id;
    if (!isBarItemId(sourceId) || !isBarItemId(targetId)) {
      return;
    }

    const temp = dockState.items.map((item) => item.id);
    const newIds = move(temp, event);
    dockState.items = newIds.map((id) => dockState.items.find((item) => item.id === id)!);
  }

  function handleDragStart(event: any) {
    setDockIsDraggingItem(true);
    const sourceId = event?.operation?.source?.id;
    customizeState.setDraggingSource(isPaletteId(sourceId) ? "palette" : "bar");
  }

  function handleDragEnd(event: any) {
    setDockIsDraggingItem(false);
    customizeState.setDraggingSource(null);

    if (event?.canceled) return;

    const sourceId = event?.operation?.source?.id;
    const targetId = event?.operation?.target?.id;
    if (!sourceId || !targetId) return;

    if (isPaletteId(sourceId)) {
      const newItem = buildItemFromPaletteId(sourceId);
      if (!newItem) return;
      if (isGroupId(targetId)) {
        const group = targetId.slice(GROUP_PREFIX.length) as "left" | "center" | "right";
        dockStateActions.insertItemInGroup(newItem, group);
      } else if (isBarItemId(targetId)) {
        const targetIndex = dockState.items.findIndex((item) => item.id === targetId);
        if (targetIndex !== -1) {
          dockStateActions.insertItemAt(newItem, targetIndex);
        } else {
          dockStateActions.insertItemInGroup(newItem, "center");
        }
      }
      return;
    }

    if (isBarItemId(sourceId) && targetId === WEG_CUSTOMIZE_REMOVE_ZONE_ID) {
      dockStateActions.removeOrUnpin(sourceId);
    }
  }
</script>

<DragDropProvider
  {manager}
  onDragStart={handleDragStart}
  onDragOver={handleDragOver}
  onDragEnd={handleDragEnd}
>
  {#if customizeState.active}
    <CustomizeOverlay />
  {/if}

  <div
    role="toolbar"
    tabindex="0"
    data-has-margin={!!settings?.margin}
    data-size={settings?.mode === SeelenWegMode.FullWidth ? "full-width" : "min-content"}
    class="taskbar {settingsState.position.toLowerCase()}"
    class:horizontal={isHorizontal}
    class:vertical={!isHorizontal}
    class:hidden={dockShouldBeHidden.value}
    class:taskbar-customizing={customizeState.active}
    oncontextmenu={onContextMenu}
  >
    <BackgroundByLayers />
    <div class="weg-items-container">
      <div class="weg-items">
        {#if isEmpty && !customizeState.active}
          <span class="weg-empty-state-label">{$t("weg.empty")}</span>
        {:else}
          <DockItemsGroup id="left" items={visibleGroupedItems.left} {itemIndexById} />
          <DockItemsGroup id="center" items={visibleGroupedItems.center} {itemIndexById} />
          <DockItemsGroup id="right" items={visibleGroupedItems.right} {itemIndexById} />
        {/if}
      </div>
    </div>
  </div>

  <DragOverlay>
    {#snippet children(source)}
      {@const paletteItem = resolveOverlayPalette(source.id as string)}
      {#if paletteItem}
        <div class="weg-customize-tile weg-customize-tile-overlay">
          <span class="weg-customize-tile-icon">
            <Icon iconName={paletteItem.icon as IconName} />
          </span>
          <span class="weg-customize-tile-label">{paletteItem.label}</span>
        </div>
      {:else}
        {@const overlayItem = dockState.items.find((c) => c.id === source.id)}
        {#if overlayItem}
          <WegItemSwitch item={overlayItem} isOverlay />
        {/if}
      {/if}
    {/snippet}
  </DragOverlay>
</DragDropProvider>
