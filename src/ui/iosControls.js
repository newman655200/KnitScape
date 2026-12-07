import { html, nothing } from "lit-html";
import { ref } from "lit-html/directives/ref.js";
import { glyph } from "./iosIcons.js";

const dialogs = new WeakMap();
const menuTriggers = new WeakMap();
const stopKeys = event => event.stopPropagation();

export function needleTypeColor(type) {
  const colors = ["#4B49C8", "#0A7A9C", "#8E3FB8", "#6E5A3A"];
  return colors[(Math.max(1, Number(type) || 1) - 1) % colors.length];
}

// Dialogs stay mounted. Only connected DOM lifecycle callbacks use browser APIs,
// so the same view templates can also be rendered by the SSR validation scripts.
export function iosDialog({ id, title, open, content, onClose, closeLabel,
  trigger, leading = nothing, footer = nothing, className = "", onOpen,
  closePosition = "right", preventClose = false }) {
  const config = { open, trigger };
  return html`<dialog id=${id} data-ui="ios" class="ios-sheet ios-classic-sheet ${className}"
    aria-labelledby=${`${id}-title`}
    ${ref(dialog => {
      if (!dialog) return;
      const state = dialogs.get(dialog) ?? {};
      state.config = config;
      dialogs.set(dialog, state);
      queueMicrotask(() => {
        if (!dialog.isConnected || state.config !== config) return;
        if (open && !dialog.open) {
          state.trigger = trigger ?? dialog.ownerDocument.activeElement;
          dialog.showModal();
          onOpen?.(dialog);
        } else if (!open && dialog.open) dialog.close();
      });
    })}
    @keydown=${stopKeys} @keyup=${stopKeys}
    @cancel=${event => { if (preventClose) event.preventDefault(); }}
    @close=${event => {
      const state = dialogs.get(event.currentTarget);
      onClose?.();
      if (state?.trigger?.isConnected) state.trigger.focus();
    }}
    @click=${event => {
      if (preventClose || event.target !== event.currentTarget) return;
      const bounds = event.currentTarget.getBoundingClientRect();
      if (event.clientX < bounds.left || event.clientX > bounds.right ||
        event.clientY < bounds.top || event.clientY > bounds.bottom) event.currentTarget.close();
    }}>
    <header class="ios-sheet-header">
      <div class="ios-sheet-leading">${leading}</div>
      <h2 id=${`${id}-title`}>${title}</h2>
      <button type="button" class=${closePosition === "left" ? "ios-sheet-close ios-sheet-close-left" : "ios-sheet-close"} aria-label=${closeLabel} ?disabled=${preventClose}
        @click=${event => event.currentTarget.closest("dialog").close()}>${closeLabel}</button>
    </header>
    <div class="ios-sheet-body">${content}</div>
    ${footer === nothing ? nothing : html`<footer class="ios-sheet-footer">${footer}</footer>`}
  </dialog>`;
}

function menuButtons(menu) {
  return [...menu.querySelectorAll('[role^="menuitem"]:not(:disabled)')];
}

function closeMenu(menu, restoreFocus = true) {
  const trigger = menuTriggers.get(menu);
  if (menu.matches(":popover-open")) menu.hidePopover();
  trigger?.setAttribute("aria-expanded", "false");
  if (restoreFocus && trigger?.isConnected) trigger.focus();
  return trigger;
}

function openMenu(trigger, menuId, last = false) {
  const menu = trigger.ownerDocument.getElementById(menuId);
  if (!menu) return;
  menuTriggers.set(menu, trigger);
  menu.showPopover();
  trigger.setAttribute("aria-expanded", "true");
  const bounds = trigger.getBoundingClientRect();
  const viewport = trigger.ownerDocument.documentElement;
  const width = menu.offsetWidth;
  const height = menu.offsetHeight;
  menu.style.left = `${Math.max(8, Math.min(bounds.right - width, viewport.clientWidth - width - 8))}px`;
  menu.style.top = `${Math.max(8, Math.min(bounds.bottom + 6, viewport.clientHeight - height - 8))}px`;
  const buttons = menuButtons(menu);
  (last ? buttons.at(-1) : buttons[0])?.focus();
}

export function iosMenu({ id, label, items, triggerContent = glyph("more"), disabled = false, className = "" }) {
  const menuId = `${id}-menu`;
  return html`<button type="button" id=${id} class="ios-btn-capsule ios-icon-button view ${className}"
    aria-label=${label} title=${label} aria-haspopup="menu" aria-expanded="false" aria-controls=${menuId} popovertarget=${menuId}
    ?disabled=${disabled}
    @click=${event => {
      event.preventDefault?.();
      const menu = event.currentTarget.ownerDocument.getElementById(menuId);
      if (menu?.matches(":popover-open")) closeMenu(menu);
      else openMenu(event.currentTarget, menuId);
    }}
    @keydown=${event => {
      event.stopPropagation();
      if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
      event.preventDefault();
      openMenu(event.currentTarget, menuId, event.key === "ArrowUp");
    }} @keyup=${stopKeys}>${triggerContent}</button>
    <div id=${menuId} data-ui="ios" class="ios-popup-menu" popover="auto" role="menu" aria-label=${label}
      @toggle=${event => {
        const trigger = menuTriggers.get(event.currentTarget);
        trigger?.setAttribute("aria-expanded", String(event.newState === "open"));
      }}
      @keydown=${event => {
        event.stopPropagation();
        const menu = event.currentTarget;
        if (event.key === "Escape" || event.key === "Tab") {
          if (event.key === "Escape") event.preventDefault();
          closeMenu(menu);
          return;
        }
        const buttons = menuButtons(menu);
        const index = buttons.indexOf(menu.ownerDocument.activeElement);
        const next = event.key === "ArrowDown" ? (index + 1) % buttons.length
          : event.key === "ArrowUp" ? (index - 1 + buttons.length) % buttons.length
          : event.key === "Home" ? 0 : event.key === "End" ? buttons.length - 1 : null;
        if (next !== null) { event.preventDefault(); buttons[next]?.focus(); }
      }} @keyup=${stopKeys}>
      ${items.map(item => html`<button type="button" id=${item.id ?? nothing} role=${Object.hasOwn(item, "checked") ? "menuitemcheckbox" : "menuitem"}
        aria-checked=${Object.hasOwn(item, "checked") ? String(Boolean(item.checked)) : nothing}
        class="ios-popup-item ${item.danger ? "ios-popup-danger" : ""}" tabindex="-1" ?disabled=${item.disabled}
        @keydown=${event => item.onKeydown?.(event)} @click=${event => {
          const trigger = closeMenu(event.currentTarget.closest('[role="menu"]'));
          item.action?.(event, trigger);
        }}>
        <span class="ios-popup-item-copy"><span>${item.label}</span>${item.description ? html`<small>${item.description}</small>` : nothing}</span>
        ${item.checked ? glyph("check") : item.icon ?? nothing}
      </button>`)}
    </div>`;
}

export function iosSegment({ label, value, options, onChange, id }) {
  const enabled = options.filter(option => !option.disabled);
  const selected = enabled.some(option => option.value === value) ? value : enabled[0]?.value;
  return html`<div class="ios-seg" role="radiogroup" aria-label=${label} id=${id ?? nothing}
    @keydown=${event => {
      event.stopPropagation();
      const index = enabled.findIndex(option => option.value === value);
      const next = ["ArrowRight", "ArrowDown"].includes(event.key) ? (index + 1) % enabled.length
        : ["ArrowLeft", "ArrowUp"].includes(event.key) ? (index - 1 + enabled.length) % enabled.length
        : event.key === "Home" ? 0 : event.key === "End" ? enabled.length - 1 : null;
      if (next === null || !enabled[next]) return;
      event.preventDefault();
      const option = enabled[next];
      onChange(option.value, event);
      const buttons = [...event.currentTarget.querySelectorAll('[role="radio"]:not(:disabled)')];
      buttons[next]?.focus();
    }} @keyup=${stopKeys}>
    ${options.map(option => html`<button type="button" role="radio" aria-checked=${option.value === value}
      tabindex=${option.value === selected ? "0" : "-1"} ?disabled=${option.disabled}
      @click=${event => onChange(option.value, event)}>${option.icon ?? nothing}${option.label}</button>`)}
  </div>`;
}

export function iosStepper({ label, value, min, max, step = 1, onChange, increaseLabel, decreaseLabel }) {
  return html`<span class="ios-stepper" role="group" aria-label=${label} @keydown=${stopKeys} @keyup=${stopKeys}>
    <button type="button" aria-label=${decreaseLabel} ?disabled=${value <= min}
      @click=${event => onChange(Math.max(min, Number(value) - step), event)}>${glyph("minus")}</button>
    <button type="button" aria-label=${increaseLabel} ?disabled=${value >= max}
      @click=${event => onChange(Math.min(max, Number(value) + step), event)}>${glyph("plus")}</button>
  </span>`;
}
