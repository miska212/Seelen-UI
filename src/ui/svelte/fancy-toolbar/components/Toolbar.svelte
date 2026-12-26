<script lang="ts">
  import { invoke, SeelenCommand, Widget } from "@seelen-ui/lib";
  import type { ContextMenu, ContextMenuItem, PluginId, WidgetId } from "@seelen-ui/lib/types";
  import { Alignment, FancyToolbarSide } from "@seelen-ui/lib/types";
  import { DragDropProvider, DragOverlay } from "@dnd-kit/svelte";
  import { move } from "@dnd-kit/helpers";
  import { onDestroy, onMount } from "svelte";
  import { BackgroundByLayers } from "libs/ui/svelte/components/BackgroundByLayers";
  import { getResourceText } from "libs/ui/react/utils/index.ts";
  import { createDragDropManager } from "libs/ui/dnd.ts";
  import { locale, t } from "../i18n/index.ts";
  import { listToGroups, plugins, restoreStateToDefault, toolbarActions, toolbarState } from "../state/items.svelte.ts";
  import { settingsState } from "../state/settings.svelte.ts";
  import { hiddenByAutohide, setToolbarIsDraggingItem } from "../state/hidden.svelte.ts";
  import { CUSTOMIZE_REMOVE_ZONE_ID, customizeState } from "../state/customize.svelte.ts";
  import { windowsState } from "../state/windows.svelte.ts";
  import { matchIds } from "../utils.ts";
  import { Icon } from "libs/ui/svelte/components/Icon";
  import type { IconName } from "libs/ui/icons";
  import ItemsGroup from "./ItemsGroup.svelte";
  import CornerAction from "./CornerAction.svelte";
  import Item from "./Item.svelte";
  import CustomizeOverlay from "./CustomizeOverlay.svelte";

  // Workaround for https://github.com/clauderic/dnd-kit/issues/2112
  const manager = createDragDropManager();
  onDestroy(() => manager.destroy());

  // ── Derived splits ───────────────────────────────────────────────────────

  const groups = $derived(listToGroups(toolbarState.items, true));

  // dnd-kit's `move()` reorders by index within the full, unfiltered items
  // array, so sortables must report their true index there, not their
  // position within the (possibly filtered) rendered group.
  const itemIndexById = $derived.by(() => {
    const map = new Map<string, number>();
    toolbarState.items.forEach((item, i) => {
      map.set(typeof item === "string" ? item : item.id, i);
    });
    return map;
  });

  // ── Context menu ─────────────────────────────────────────────────────────

  const identifier = crypto.randomUUID();
  const modulesIdentifier = crypto.randomUUID();
  const onContextMenuClickEvent = "onContextMenuClick";
  const onTogglePluginEvent = "onTogglePlugin";

  let unlistenContextMenuClick: (() => void) | undefined;
  let unlistenTogglePlugin: (() => void) | undefined;

  onMount(() => {
    Widget.self.webview
      .listen(onContextMenuClickEvent, ({ payload }) => {
        const { key } = payload as any;
        if (key === "customize") {
          customizeState.toggle();
        }
        if (key === "reoder") {
          toolbarState.state = {
            ...toolbarState.state,
            isReorderDisabled: !toolbarState.isReorderDisabled,
          };
        }
        if (key === "task_manager") {
          invoke(SeelenCommand.OpenFile, { path: "Taskmgr.exe" });
        }
        if (key === "settings") {
          invoke(SeelenCommand.TriggerWidget, {
            payload: { id: "@seelen/settings" as WidgetId },
          });
        }
        if (key === "restore") {
          restoreStateToDefault();
        }
      })
      .then((fn) => {
        unlistenContextMenuClick = fn;
      });

    Widget.self.webview
      .listen(onTogglePluginEvent, ({ payload }) => {
        const { key: pluginId, checked } = payload as any;
        if (checked) {
          toolbarActions.addItem(pluginId);
        } else {
          toolbarActions.removeItem(pluginId);
        }
      })
      .then((fn) => {
        unlistenTogglePlugin = fn;
      });
  });

  onDestroy(() => {
    unlistenContextMenuClick?.();
    unlistenTogglePlugin?.();
  });

  function buildContextMenu(): ContextMenu {
    const language = locale.value;

    function isAlreadyAdded(id: PluginId): boolean {
      return toolbarState.items.some((item) => item === id);
    }

    return {
      identifier,
      items: [
        {
          type: "Submenu",
          icon: "CgExtensionAdd",
          label: $t("context_menu.modules"),
          identifier: modulesIdentifier,
          items: [
            {
              type: "Item",
              key: "restore",
              icon: "TbRestore",
              label: $t("context_menu.restore"),
              callbackEvent: onContextMenuClickEvent,
            },
            { type: "Separator" },
            ...plugins.value
              .map<Extract<ContextMenuItem, { type: "Item" }>>((plugin) => ({
                type: "Item",
                key: plugin.id,
                label: getResourceText(plugin.metadata.displayName, language),
                icon: plugin.icon,
                callbackEvent: onTogglePluginEvent,
                checked: isAlreadyAdded(plugin.id),
              }))
              .toSorted((p1, p2) => p1.label.localeCompare(p2.label)),
          ],
        },
        { type: "Separator" },
        {
          type: "Item",
          key: "customize",
          icon: "TbLayoutGridAdd",
          label: $t("context_menu.customize"),
          callbackEvent: onContextMenuClickEvent,
        },
        {
          type: "Item",
          key: "reoder",
          icon: toolbarState.isReorderDisabled ? "VscUnlock" : "VscLock",
          label: $t(
            toolbarState.isReorderDisabled ? "context_menu.reorder_enable" : "context_menu.reorder_disable",
          ),
          callbackEvent: onContextMenuClickEvent,
        },
        {
          type: "Item",
          key: "task_manager",
          icon: "PiChartLineFill",
          label: $t("context_menu.task_manager"),
          callbackEvent: onContextMenuClickEvent,
          checked: null,
          disabled: false,
        },
        {
          type: "Item",
          key: "settings",
          icon: "RiSettings4Fill",
          label: $t("context_menu.settings"),
          callbackEvent: onContextMenuClickEvent,
        },
      ],
    };
  }

  function handleContextMenu() {
    const alignY = settingsState.position === FancyToolbarSide.Bottom ? Alignment.End : Alignment.Start;
    invoke(SeelenCommand.TriggerContextMenu, {
      menu: { ...buildContextMenu(), alignX: Alignment.Center, alignY },
      forwardTo: null,
    });
  }

  // ── DnD ──────────────────────────────────────────────────────────────────

  const PALETTE_PREFIX = "palette::";
  const GROUP_PREFIX = "group::";

  function isPaletteId(id: unknown): id is string {
    return typeof id === "string" && id.startsWith(PALETTE_PREFIX);
  }

  function isGroupId(id: unknown): id is string {
    return typeof id === "string" && id.startsWith(GROUP_PREFIX);
  }

  function isBarItemId(id: unknown): id is string {
    return typeof id === "string" &&
      !isPaletteId(id) &&
      !isGroupId(id) &&
      id !== CUSTOMIZE_REMOVE_ZONE_ID;
  }

  function handleDragStart(event: any) {
    setToolbarIsDraggingItem(true);
    const sourceId = event?.operation?.source?.id;
    customizeState.setDraggingSource(isPaletteId(sourceId) ? "palette" : "bar");
  }

  function handleDragOver(event: any) {
    const sourceId = event?.operation?.source?.id;
    const targetId = event?.operation?.target?.id;
    if (!isBarItemId(sourceId) || !isBarItemId(targetId)) {
      return;
    }

    const temp = toolbarState.items.map((item) => (typeof item === "string" ? item : item.id));
    const newIds = move(temp, event);
    toolbarState.items = newIds.map((id) => toolbarState.items.find((i) => matchIds(i, id))!);
  }

  function handleDragEnd(event: any) {
    setToolbarIsDraggingItem(false);
    customizeState.setDraggingSource(null);

    if (event?.canceled) return;

    const sourceId = event?.operation?.source?.id;
    const targetId = event?.operation?.target?.id;
    if (!sourceId || !targetId) return;

    if (isPaletteId(sourceId)) {
      const pluginId = sourceId.slice(PALETTE_PREFIX.length) as PluginId;
      if (isGroupId(targetId)) {
        const placement = targetId.slice(GROUP_PREFIX.length) as "left" | "center" | "right";
        toolbarActions.insertItemInGroup(pluginId, placement);
      } else if (isBarItemId(targetId)) {
        const targetIndex = toolbarState.items.findIndex((i) => matchIds(i, targetId));
        if (targetIndex !== -1) {
          toolbarActions.insertItemAt(pluginId, targetIndex);
        } else {
          toolbarActions.addItem(pluginId);
        }
      }
      return;
    }

    if (isBarItemId(sourceId) && targetId === CUSTOMIZE_REMOVE_ZONE_ID) {
      toolbarActions.removeItem(sourceId);
    }
  }

  // ── Resolve overlay item ──────────────────────────────────────────────────

  function resolveOverlayPalette(sourceId: string) {
    if (!isPaletteId(sourceId)) return null;
    const pluginId = sourceId.slice(PALETTE_PREFIX.length) as PluginId;
    const plugin = plugins.value.find((p) => p.id === pluginId);
    if (!plugin) return null;
    return {
      label: getResourceText(plugin.metadata.displayName, locale.value),
      icon: plugin.icon,
    };
  }

  function resolveOverlayModule(sourceId: string) {
    if (isPaletteId(sourceId)) return null;
    const entry = toolbarState.items.find((i) => matchIds(i, sourceId));
    if (!entry) return null;
    if (typeof entry === "string") {
      const plugin = plugins.value.find((p) => p.id === entry);
      if (!plugin) return null;
      return { ...(plugin.plugin as any), id: entry };
    }
    return entry;
  }

  function resolveOverlayPlacement(sourceId: string) {
    for (const placement of ["left", "center", "right"] as const) {
      if (groups[placement].some((i) => matchIds(i, sourceId))) return placement;
    }
    return "center";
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
    class="ft-bar {settingsState.position.toLowerCase()}"
    class:ft-bar-hidden={hiddenByAutohide.value}
    class:ft-bar-customizing={customizeState.active}
    data-has-margin={!!settingsState.margin}
    data-there-is-maximized-on-background={windowsState.thereIsMaximizedOnBg}
    oncontextmenu={handleContextMenu}
  >
    <CornerAction />
    <BackgroundByLayers />

    <ItemsGroup placement="left" items={groups.left} {itemIndexById} />
    <ItemsGroup placement="center" items={groups.center} {itemIndexById} />
    <ItemsGroup placement="right" items={groups.right} {itemIndexById} />

    <CornerAction />
  </div>

  <DragOverlay>
    {#snippet children(source)}
      {@const paletteItem = resolveOverlayPalette(source.id as string)}
      {#if paletteItem}
        <div class="ft-customize-tile ft-customize-tile-overlay">
          <span class="ft-customize-tile-icon">
            <Icon iconName={paletteItem.icon as IconName} />
          </span>
          <span class="ft-customize-tile-label">{paletteItem.label}</span>
        </div>
      {:else}
        {@const module = resolveOverlayModule(source.id as string)}
        {#if module}
          <Item {module} placement={resolveOverlayPlacement(source.id as string)} />
        {/if}
      {/if}
    {/snippet}
  </DragOverlay>
</DragDropProvider>
