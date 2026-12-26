<script lang="ts">
  import { createDroppable } from "@dnd-kit/svelte";
  import type { PluginId } from "@seelen-ui/lib/types";
  import { getResourceText } from "libs/ui/react/utils/index.ts";
  import { Icon } from "libs/ui/svelte/components/Icon";
  import { locale, t } from "../i18n/index.ts";
  import { CUSTOMIZE_REMOVE_ZONE_ID, customizeState } from "../state/customize.svelte.ts";
  import { plugins, restoreStateToDefault, toolbarActions, toolbarState } from "../state/items.svelte.ts";
  import PaletteItem from "./PaletteItem.svelte";

  let search = $state("");

  const removeZone = createDroppable({
    id: CUSTOMIZE_REMOVE_ZONE_ID,
    data: { type: "remove-zone" },
  });

  const addedIds = $derived(
    new Set(toolbarState.items.filter((item): item is PluginId => typeof item === "string")),
  );

  const availablePlugins = $derived.by(() => {
    const language = locale.value;
    const query = search.trim().toLowerCase();

    return plugins.value
      .filter((plugin) => !addedIds.has(plugin.id))
      .map((plugin) => ({
        id: plugin.id,
        label: getResourceText(plugin.metadata.displayName, language),
        icon: plugin.icon,
      }))
      .filter((plugin) => !query || plugin.label.toLowerCase().includes(query))
      .toSorted((a, b) => a.label.localeCompare(b.label));
  });

  const isDraggingFromBar = $derived(customizeState.draggingSource === "bar");
  const isOverRemoveZone = $derived(isDraggingFromBar && removeZone.isDropTarget);

  function handleAdd(pluginId: PluginId) {
    toolbarActions.addItem(pluginId);
  }
</script>

<div
  class="ft-customize-overlay"
  class:is-removing={isDraggingFromBar}
  class:is-remove-target={isOverRemoveZone}
  {@attach removeZone.attach}
  role="dialog"
  aria-modal="true"
  aria-label={$t("customize.title")}
>
  <div class="ft-customize-panel">
    <header class="ft-customize-header">
      <div class="ft-customize-heading">
        <h1 class="ft-customize-title">{$t("customize.title")}</h1>
        <p class="ft-customize-subtitle">{$t("customize.subtitle")}</p>
      </div>
      <div class="ft-customize-actions">
        <button
          type="button"
          data-skin="button"
          onclick={() => restoreStateToDefault()}
        >
          <Icon iconName="TbRestore" />
          <span>{$t("context_menu.restore")}</span>
        </button>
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
      <div class="ft-customize-remove-banner" class:active={isOverRemoveZone}>
        <Icon iconName="TbTrash" />
        <span>{$t("customize.drop_to_remove")}</span>
      </div>
    {:else}
      <div class="ft-customize-search">
        <input
          type="search"
          data-skin="input"
          placeholder={$t("customize.search_placeholder")}
          bind:value={search}
        />
      </div>
    {/if}

    <div class="ft-customize-grid-wrapper">
      {#if availablePlugins.length === 0}
        <p class="ft-customize-empty">
          {search.trim() ? $t("customize.no_results") : $t("customize.all_added")}
        </p>
      {:else}
        <div class="ft-customize-grid">
          {#each availablePlugins as plugin (plugin.id)}
            <PaletteItem
              pluginId={plugin.id}
              label={plugin.label}
              icon={plugin.icon}
              onAdd={handleAdd}
            />
          {/each}
        </div>
      {/if}
    </div>
  </div>
</div>
