import { listen } from "@tauri-apps/api/event";
import { systemState } from "./system.svelte.ts";

export const WEG_CUSTOMIZE_EVENT = "weg::customize";
export const WEG_CUSTOMIZE_REMOVE_ZONE_ID = "weg-customize-remove-zone";
export const WEG_PALETTE_PREFIX = "palette::";

export interface CustomizeEventPayload {
  active?: boolean;
  monitorId?: string;
}

let _active = $state(false);
let _draggingSource = $state<"bar" | "palette" | null>(null);

class CustomizeState {
  get active(): boolean {
    return _active;
  }

  get draggingSource(): "bar" | "palette" | null {
    return _draggingSource;
  }

  open() {
    _active = true;
  }

  close() {
    _active = false;
    _draggingSource = null;
  }

  toggle() {
    if (_active) {
      this.close();
    } else {
      this.open();
    }
  }

  setDraggingSource(source: "bar" | "palette" | null) {
    _draggingSource = source;
  }
}

export const customizeState = new CustomizeState();

listen<CustomizeEventPayload>(WEG_CUSTOMIZE_EVENT, ({ payload }) => {
  const targetMonitor = payload?.monitorId;
  if (targetMonitor) {
    if (targetMonitor !== systemState.currentMonitor.id) return;
  } else if (!systemState.currentMonitor.isPrimary) {
    return;
  }

  if (typeof payload?.active === "boolean") {
    if (payload.active) {
      customizeState.open();
    } else {
      customizeState.close();
    }
  } else {
    customizeState.toggle();
  }
});
