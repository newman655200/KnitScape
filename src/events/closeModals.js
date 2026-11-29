import { dispatch } from "../state";

export function closeModals() {
  document.getElementById("site").addEventListener("pointerdown", (e) => {
    // close modals if click/touch outside taskbar
    dispatch({
      showSettings: false,
      showDownload: false,
    });
  });
}
