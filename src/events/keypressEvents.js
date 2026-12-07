import { dispatch } from "../state";
import { openSaveProjectDialog } from "../views/saveProjectDialog.js";

const hotkeys = {
  // UI
  Escape: () =>
    dispatch({
      showSettings: false,
    }),
};

export function addKeypressListeners() {
  window.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
      e.preventDefault();
      openSaveProjectDialog({ trigger: e.target });
    } else if (e.key in hotkeys) hotkeys[e.key]();
  }, { capture: true });

}
