<script lang="ts">
  import type { ToolbarItem } from "@seelen-ui/lib/types";
  import { createSortable } from "@dnd-kit/svelte/sortable";
  import { RestrictToHorizontalAxis } from "@dnd-kit/abstract/modifiers";
  import { toolbarState } from "../state/items.svelte.ts";
  import { customizeState } from "../state/customize.svelte.ts";
  import Item from "./Item.svelte";

  interface Props {
    module: ToolbarItem;
    index: number;
    pluginId?: string;
    placement: string;
  }

  let { module, index, pluginId, placement }: Props = $props();

  const sortable = createSortable({
    get id() {
      return module.id;
    },
    get index() {
      return index;
    },
    get disabled() {
      return !customizeState.active && toolbarState.isReorderDisabled;
    },
    get modifiers() {
      return customizeState.active ? [] : [RestrictToHorizontalAxis];
    },
    data: { source: "bar" },
  });
</script>

<Item {module} {sortable} {pluginId} {placement} />
