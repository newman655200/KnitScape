import assert from 'node:assert/strict';
function renderMarkup(value, handlers = []) {
  if (value?.strings) {
    return value.values.reduce((text, item, index) => {
      let prefix = value.strings[index];
      const event = prefix.match(/@([\w-]+)=$/), property = prefix.match(/\.([\w-]+)=$/);
      const boolean = prefix.match(/\?([\w-]+)=$/);
      if (event) {
        const key = handlers.push(item) - 1;
        return text + prefix.replace(/@[\w-]+=$/, `data-event-${event[1]}="${key}"`);
      }
      if (boolean) return text + prefix.replace(/\?[\w-]+=$/, item ? boolean[1] : "");
      if (property) prefix = prefix.replace(/\.[\w-]+=$/, `${property[1]}=`);
      const content = renderMarkup(item, handlers);
      return text + prefix + (/\b[\w-]+=$/.test(prefix) ? `"${content.replaceAll('"', '&quot;')}"` : content);
    }, "") + value.strings.at(-1);
  }
  if (Array.isArray(value)) return value.map(item => renderMarkup(item, handlers)).join("");
  if (value?.values) {
    if (Array.isArray(value.values[0]) && typeof value.values.at(-1) === "function")
      return value.values[0].map((item, i) => renderMarkup(value.values.at(-1)(item, i), handlers)).join("");
    return value.values.map(item => renderMarkup(item, handlers)).join("");
  }
  return typeof value === "string" || typeof value === "number" || typeof value === "boolean" ? String(value) : "";
}
export function rendered(view) {
  const handlers = [], markup = renderMarkup(view, handlers), controls = [];
  for (const match of markup.matchAll(/<(button|input|select|textarea|form|dialog)\b([^>]*)>/g)) {
    const attrs = Object.fromEntries([...match[2].matchAll(/([\w-]+)(?:="([^"]*)"|='([^']*)'|=([^\s>]+))?/g)]
      .map(item => [item[1], item[2] ?? item[3] ?? item[4] ?? ""]));
    controls.push({ tag: match[1], attrs,
      text: markup.slice(match.index + match[0].length).split(`</${match[1]}>`)[0].replace(/<[^>]*>/g, "").trim(),
      fire(type, values = {}) {
        const handler = handlers[Number(attrs[`data-event-${type}`])];
        assert.equal(typeof handler, "function", `actual ${type} handler for ${attrs.id ?? attrs['aria-label']}`);
        const node = { value: attrs.value ?? "", checked: false, validity: { badInput: false },
          setCustomValidity(message) { this.validationMessage = message; }, reportValidity() { return !this.validationMessage; },
          checkValidity() { return !this.validationMessage; }, focus() {},
          closest() { return { matches: () => false, close() {}, hidePopover() {} }; }, ...values };
        const event = { currentTarget: node, target: node, preventDefault() {}, stopPropagation() {}, ...values.event };
        return handler(event);
      } });
  }
  return { markup, controls, find(id) { const control = controls.find(item => item.attrs.id === id);
    assert.ok(control, `rendered control #${id}`); return control; } };
}
