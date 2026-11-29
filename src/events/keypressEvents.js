import { GLOBAL_STATE, dispatch } from "../state";

const ctrlShortcuts = {
  s: () => dispatch({ showDownload: true }),
};

const hotkeys = {
  // UI
  Escape: () =>
    dispatch({
      showSettings: false,
      showDownload: false,
    }),
  d: () =>
    dispatch({
      debug: !GLOBAL_STATE.debug,
    }),
};

export function addKeypressListeners() {
  window.addEventListener("keydown", (e) => {
    if (e.ctrlKey && e.key.toLowerCase() in ctrlShortcuts) {
      e.preventDefault();
      ctrlShortcuts[e.key.toLowerCase()]();
    } else if (e.key in hotkeys) hotkeys[e.key]();
    const newHeldKeys = new Set(GLOBAL_STATE.heldKeys);
    newHeldKeys.add(e.key);
    dispatch({ heldKeys: newHeldKeys });
  });

  window.addEventListener("keyup", (e) => {
    const newHeldKeys = new Set(GLOBAL_STATE.heldKeys);
    newHeldKeys.delete(e.key);
    dispatch({ heldKeys: newHeldKeys });
  });
}
