import { html, nothing } from "lit-html";
import { GLOBAL_STATE, dispatch } from "../state";
import { t } from "../i18n/index.js";
import { iosDialog } from "../ui/iosControls.js";
import { isProjectDirty } from "../actions/projectSession.js";
import { openSaveProjectDialog } from "./saveProjectDialog.js";

let pending = null;
export function requestUnsavedChanges(action) {
  if (!isProjectDirty()) return action();
  pending = action;
  dispatch({});
}

export function unsavedChangesDialog() {
  const label = key => t(key, GLOBAL_STATE.language);
  return iosDialog({ id: "unsaved-changes-dialog", open: Boolean(pending),
    title: label("unsavedChanges.title"), closeLabel: label("newProject.cancel"),
    onClose: () => { if (pending) { pending = null; dispatch({}); } },
    content: html`<p class="ios-confirmation">${label("unsavedChanges.body")}</p>`,
    footer: pending ? html`
      <button id="unsaved-discard" type="button" class="ios-btn-capsule stop" @click=${() => {
        const action = pending; pending = null; dispatch({}); action?.();
      }}>${label("unsavedChanges.discard")}</button>
      <button id="unsaved-save" type="button" class="ios-btn-capsule project-save-button" @click=${() => {
        const action = pending; pending = null; dispatch({}); openSaveProjectDialog({ onSaved: action });
      }}>${label("taskbar.save")}</button>` : nothing });
}
