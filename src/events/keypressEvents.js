import { dispatch } from "../state";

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
};

export function addKeypressListeners() {
  window.addEventListener("keydown", (e) => {
    if (e.ctrlKey && e.key.toLowerCase() in ctrlShortcuts) {
      e.preventDefault();
      ctrlShortcuts[e.key.toLowerCase()]();
    } else if (e.key in hotkeys) hotkeys[e.key]();
  });

}
