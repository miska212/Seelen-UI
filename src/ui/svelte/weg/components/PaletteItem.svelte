<script lang="ts">
  import { createDraggable } from "@dnd-kit/svelte";
  import { Icon } from "libs/ui/svelte/components/Icon";
  import type { IconName } from "libs/ui/icons";

  export type WegPaletteKind =
    | { kind: "plugin"; pluginId: string }
    | { kind: "media" }
    | { kind: "separator" };

  interface Props {
    paletteId: string;
    label: string;
    icon: string;
    item: WegPaletteKind;
    onAdd: (item: WegPaletteKind) => void;
  }

  let { paletteId, label, icon, item, onAdd }: Props = $props();

  const draggable = createDraggable({
    get id() {
      return paletteId;
    },
    get data() {
      return { source: "palette", item };
    },
  });
</script>

<button
  type="button"
  class="weg-customize-tile"
  class:dragging={draggable.isDragging}
  {@attach draggable.attach}
  onclick={() => onAdd(item)}
>
  <span class="weg-customize-tile-icon">
    <Icon iconName={icon as IconName} />
  </span>
  <span class="weg-customize-tile-label">{label}</span>
</button>
