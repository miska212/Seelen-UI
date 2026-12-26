<script lang="ts">
  import { createDraggable } from "@dnd-kit/svelte";
  import type { PluginId } from "@seelen-ui/lib/types";
  import { Icon } from "libs/ui/svelte/components/Icon";
  import type { IconName } from "libs/ui/icons";

  interface Props {
    pluginId: PluginId;
    label: string;
    icon: string;
    onAdd: (pluginId: PluginId) => void;
  }

  let { pluginId, label, icon, onAdd }: Props = $props();

  const draggable = createDraggable({
    get id() {
      return `palette::${pluginId}`;
    },
    get data() {
      return { source: "palette", pluginId };
    },
  });
</script>

<button
  type="button"
  class="ft-customize-tile"
  class:dragging={draggable.isDragging}
  {@attach draggable.attach}
  onclick={() => onAdd(pluginId)}
>
  <span class="ft-customize-tile-icon">
    <Icon iconName={icon as IconName} />
  </span>
  <span class="ft-customize-tile-label">{label}</span>
</button>
