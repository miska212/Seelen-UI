<script lang="ts">
  import { createDroppable } from "@dnd-kit/svelte";
  import type { SwItem } from "../types.ts";
  import { customizeState } from "../state/customize.svelte.ts";
  import DraggableItem from "./DraggableItem.svelte";
  import WegItemSwitch from "./WegItemSwitch.svelte";

  interface Props {
    id: "left" | "center" | "right";
    items: SwItem[];
    itemIndexById: Map<string, number>;
  }

  let { id, items, itemIndexById }: Props = $props();

  const droppable = createDroppable({
    get id() {
      return `group::${id}`;
    },
    get disabled() {
      return !customizeState.active;
    },
    get data() {
      return { type: "bar-group", group: id };
    },
  });
</script>

<div
  class="weg-items-{id}"
  class:weg-drop-target={customizeState.active && customizeState.draggingSource === "palette" && droppable.isDropTarget}
  {@attach droppable.attach}
>
  {#each items as item (item.id)}
    <DraggableItem {item} index={itemIndexById.get(item.id) ?? 0}>
      <WegItemSwitch {item} />
    </DraggableItem>
  {/each}
</div>
