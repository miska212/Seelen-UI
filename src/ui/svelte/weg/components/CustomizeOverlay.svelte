<script lang="ts">
  import { createDroppable } from "@dnd-kit/svelte";
  import type { PluginId } from "@seelen-ui/lib/types";
  import { getResourceText } from "libs/ui/react/utils/index.ts";
  import { Icon } from "libs/ui/svelte/components/Icon";
  import { locale, t } from "../i18n/index.ts";
  import { customizeState, WEG_CUSTOMIZE_REMOVE_ZONE_ID, WEG_PALETTE_PREFIX } from "../state/customize.svelte.ts";
  import { plugins } from "../state/getters.svelte.ts";
  import { dockState, dockStateActions } from "../state/items.svelte.ts";
  import PaletteItem, { type WegPaletteKind } from "./PaletteItem.svelte";

  let search = $state("");

  const removeZone = createDroppable({
    id: WEG_CUSTOMIZE_REMOVE_ZONE_ID,
    data: { type: "remove-zone" },
  });

  const addedPluginIds = $derived(
    new Set(
      dockState.items
        .filter((item): item is Extract<typeof item, { type: "Plugin" }> => item.type === "Plugin")
        .map((item) => item.plugin),
    ),
  );

  const hasMediaModule = $derived(dockState.items.some((i) => i.type === "Media"));

  interface PaletteEntry {
    paletteId: string;
    label: string;
    icon: string;
    item: WegPaletteKind;
  }

  const availableEntries = $derived.by(() => {
    const language = locale.value;
    const query = search.trim().toLowerCase();

    const list: PaletteEntry[] = [
      {
        paletteId: `${WEG_PALETTE_PREFIX}separator`,
        label: $t("taskbar_menu.add_separator"),
        icon: "CgBorderStyleSolid",
        item: { kind: "separator" },
      },
    ];

    if (!hasMediaModule) {
      list.push({
        paletteId: `${WEG_PALETTE_PREFIX}media`,
        label: $t("taskbar_menu.media"),
        icon: "PiMusicNotesPlusFill",
        item: { kind: "media" },
      });
    }

    for (const plugin of plugins.value) {
      if (addedPluginIds.has(plugin.id)) continue;
      list.push({
        paletteId: `${WEG_PALETTE_PREFIX}plugin::${plugin.id}`,
        label: getResourceText(plugin.metadata.displayName, language),
        icon: plugin.icon,
        item: { kind: "plugin", pluginId: plugin.id },
      });
    }

    return list
      .filter((entry) => !query || entry.label.toLowerCase().includes(query))
      .toSorted((a, b) => a.label.localeCompare(b.label));
  });

  const isDraggingFromBar = $derived(customizeState.draggingSource === "bar");
  const isOverRemoveZone = $derived(isDraggingFromBar && removeZone.isDropTarget);

  function handleAdd(entry: WegPaletteKind) {
    if (entry.kind === "media") {
      dockStateActions.addMediaModule();
    } else if (entry.kind === "separator") {
      dockStateActions.insertItemInGroup({ id: crypto.randomUUID(), type: "Separator" }, "center");
    } else {
      dockStateActions.addPlugin(entry.pluginId as PluginId);
    }
  }
</script>

<div
  class="weg-customize-overlay"
  class:is-removing={isDraggingFromBar}
  class:is-remove-target={isOverRemoveZone}
  {@attach removeZone.attach}
  role="dialog"
  aria-modal="true"
  aria-label={$t("customize.title")}
>
  <div class="weg-customize-panel">
    <header class="weg-customize-header">
      <div class="weg-customize-heading">
        <h1 class="weg-customize-title">{$t("customize.title")}</h1>
        <p class="weg-customize-subtitle">{$t("customize.subtitle")}</p>
      </div>
      <div class="weg-customize-actions">
        <button
          type="button"
          data-skin="button primary"
          onclick={() => customizeState.close()}
        >
          <span>{$t("customize.done")}</span>
        </button>
      </div>
    </header>

    {#if isDraggingFromBar}
      <div class="weg-customize-remove-banner" class:active={isOverRemoveZone}>
        <Icon iconName="TbTrash" />
        <span>{$t("customize.drop_to_remove")}</span>
      </div>
    {:else}
      <div class="weg-customize-search">
        <input
          type="search"
          data-skin="input"
          placeholder={$t("customize.search_placeholder")}
          bind:value={search}
        />
      </div>
    {/if}

    <div class="weg-customize-grid-wrapper">
      {#if availableEntries.length === 0}
        <p class="weg-customize-empty">
          {search.trim() ? $t("customize.no_results") : $t("customize.all_added")}
        </p>
      {:else}
        <div class="weg-customize-grid">
          {#each availableEntries as entry (entry.paletteId)}
            <PaletteItem
              paletteId={entry.paletteId}
              label={entry.label}
              icon={entry.icon}
              item={entry.item}
              onAdd={handleAdd}
            />
          {/each}
        </div>
      {/if}
    </div>
  </div>
</div>
