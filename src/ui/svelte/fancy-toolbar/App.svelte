<script lang="ts">
  import { Widget } from "@seelen-ui/lib";
  import { onMount } from "svelte";
  import { debounce } from "lodash";
  import Toolbar from "./components/Toolbar.svelte";
  import { focused, widgetStatuses, windowsState } from "./state/windows.svelte.ts";
  import { settingsState } from "./state/settings.svelte.ts";
  import { customizeState } from "./state/customize.svelte.ts";

  const startMenuExes = ["SearchHost.exe", "StartMenuExperienceHost.exe"];

  const topWindowIsFullscreen = $derived(windowsState.topInteractableWindow?.isFullscreen);

  const focusedIsAppsMenu = $derived(
    startMenuExes.some((program) => (focused.value?.exe || "").endsWith(program)) ||
      widgetStatuses.value.some(
        (w) => w.widgetId === "@seelen/apps-menu" && w.webviewWindowId === focused.value?.id,
      ),
  );

  const showWidget = $derived(customizeState.active || !topWindowIsFullscreen || focusedIsAppsMenu);
  const setWidgetVisibility = debounce((value: boolean) => {
    if (value) {
      Widget.self.show();
    } else {
      Widget.self.hide();
    }
  }, 100);

  $effect(() => {
    if (settingsState.isReady) {
      setWidgetVisibility(showWidget);
    }
  });

  onMount(() => {
    Widget.self.ready({ show: false }).then(() => {
      settingsState.isReady = true;
    });
  });
  function handleKeyDown(e: KeyboardEvent) {
    if (e.key === "Escape" && customizeState.active) {
      customizeState.close();
    }
  }
</script>

<svelte:window onkeydown={handleKeyDown} />
<Toolbar />
