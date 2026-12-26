<script lang="ts">
  import { createDroppable } from "@dnd-kit/svelte";
  import type { ToolbarItem, ToolbarItem2 } from "@seelen-ui/lib/types";
  import { plugins } from "../state/items.svelte.ts";
  import { customizeState } from "../state/customize.svelte.ts";
  import SortableItem from "./SortableItem.svelte";

  interface Props {
    placement: "left" | "center" | "right";
    items: ToolbarItem2[];
    itemIndexById: Map<string, number>;
  }

  let { placement, items, itemIndexById }: Props = $props();

  const droppable = createDroppable({
    get id() {
      return `group::${placement}`;
    },
    get disabled() {
      return !customizeState.active;
    },
    get data() {
      return { type: "bar-group", placement };
    },
  });

  let entries = $derived.by(() => {
    const expanded: { pluginId?: string; index: number; item: ToolbarItem }[] = [];
    for (const entry of items) {
      if (typeof entry !== "string") {
        const index = itemIndexById.get(entry.id) ?? 0;
        expanded.push({ item: entry, index });
        continue;
      }

      const index = itemIndexById.get(entry) ?? 0;
      const plugin = plugins.value.find((p) => p.id === entry);
      if (plugin) {
        expanded.push({
          item: { ...(plugin.plugin as ToolbarItem), id: plugin.id },
          pluginId: plugin.id,
          index,
        });
      }
    }
    return expanded;
  });
</script>

<div
  class="ft-bar-container ft-bar-{placement}"
  class:ft-bar-drop-target={customizeState.active && customizeState.draggingSource === "palette" && droppable.isDropTarget}
  {@attach droppable.attach}
>
  {#each entries as entry (entry.item.id)}
    <SortableItem module={entry.item} index={entry.index} pluginId={entry.pluginId} {placement} />
  {/each}
</div>
