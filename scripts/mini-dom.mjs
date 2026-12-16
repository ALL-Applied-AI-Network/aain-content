// mini-dom.mjs: just enough of the DOM to drive the site's small UI modules in a test, without a browser or a package
// (the repository has no jsdom, linkedom or happy-dom, and its node_modules are shared, so nothing gets installed).
//
// Elements with attributes, classes, data-*, text, a tree (append, prepend, after), simple selectors (tag, #id, .class,
// [attr] and [attr="value"], joined by spaces for descendants, and comma lists), closest/contains/querySelector(All),
// events that bubble to the document, focus that fires focusout then focusin, and a window whose timers and animation
// frames run only when the test says so. Used by scripts/test-site-pages.mjs.

const kebab = (k) => k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

class Target {
  constructor() { this._listeners = new Map(); }
  addEventListener(type, fn) {
    if (!this._listeners.has(type)) this._listeners.set(type, []);
    this._listeners.get(type).push(fn);
  }
  removeEventListener(type, fn) {
    const list = this._listeners.get(type);
    const i = list ? list.indexOf(fn) : -1;
    if (i >= 0) list.splice(i, 1);
  }
  _fire(e) {
    e.currentTarget = this;
    for (const fn of [...(this._listeners.get(e.type) ?? [])]) fn.call(this, e);
  }
}

export class MiniEvent {
  constructor(type, init = {}) {
    this.type = type;
    this.bubbles = false;
    this.button = 0;
    this.metaKey = this.ctrlKey = this.shiftKey = this.altKey = false;
    this.relatedTarget = null;
    Object.assign(this, init);
    this.defaultPrevented = false;
    this.target = null;
    this._stopped = false;
  }
  preventDefault() { this.defaultPrevented = true; }
  stopPropagation() { this._stopped = true; }
}

class Text {
  constructor(data) { this.nodeType = 3; this.data = String(data); this.parentNode = null; }
  get textContent() { return this.data; }
}

/** One compound selector: tag, #id, .classes, [attr] / [attr="v"]. */
function parseCompound(src) {
  const c = { tag: null, id: null, classes: [], attrs: [] };
  const re = /^([a-zA-Z][\w-]*)|#([\w-]+)|\.([\w-]+)|\[([\w-]+)(?:="([^"]*)")?\]/y;
  let at = 0;
  while (at < src.length) {
    re.lastIndex = at;
    const m = re.exec(src);
    if (!m) throw new Error(`mini-dom: unsupported selector "${src}"`);
    if (m[1]) c.tag = m[1].toLowerCase();
    else if (m[2]) c.id = m[2];
    else if (m[3]) c.classes.push(m[3]);
    else c.attrs.push([m[4], m[5]]);
    // (with the sticky flag, ^ still means the start of the string, so a tag name matches only first)
    at = re.lastIndex;
  }
  return c;
}
function matchesCompound(el, c) {
  if (c.tag && el.localName !== c.tag) return false;
  if (c.id && el.getAttribute("id") !== c.id) return false;
  for (const k of c.classes) if (!el.classList.contains(k)) return false;
  for (const [name, value] of c.attrs) {
    if (!el.hasAttribute(name)) return false;
    if (value !== undefined && el.getAttribute(name) !== value) return false;
  }
  return true;
}
function matches(el, selector) {
  return selector.split(",").some((one) => {
    const parts = one.trim().split(/\s+/).map(parseCompound);
    if (!matchesCompound(el, parts[parts.length - 1])) return false;
    let node = el.parentElement;
    for (let i = parts.length - 2; i >= 0; i--) {
      while (node && !matchesCompound(node, parts[i])) node = node.parentElement;
      if (!node) return false;
      node = node.parentElement;
    }
    return true;
  });
}

const REFLECTED = ["href", "rel", "src", "alt", "type", "value", "name", "decoding", "width", "height", "role"];
const FOCUSABLE = new Set(["a", "button", "input", "select", "textarea"]);

export class MiniElement extends Target {
  constructor(doc, tag) {
    super();
    this.nodeType = 1;
    this.ownerDocument = doc;
    this.localName = tag.toLowerCase();
    this.tagName = tag.toUpperCase();
    this.parentNode = null;
    this.childNodes = [];
    this._attrs = new Map();
    this._rect = { top: 0, right: 0, bottom: 0, left: 0, width: 0, height: 0 };
    this.innerHTMLSet = "";
    const props = new Map();
    this.style = { setProperty: (k, v) => props.set(k, String(v)), getPropertyValue: (k) => props.get(k) ?? "", removeProperty: (k) => props.delete(k) };
    const el = this;
    this.dataset = new Proxy({}, {
      get: (_, k) => (typeof k === "string" ? el.getAttribute(`data-${kebab(k)}`) ?? undefined : undefined),
      set: (_, k, v) => { el.setAttribute(`data-${kebab(String(k))}`, v); return true; },
    });
    this.classList = {
      contains: (c) => el.className.split(/\s+/).includes(c),
      add: (...cs) => { const set = new Set(el.className.split(/\s+/).filter(Boolean)); cs.forEach((c) => set.add(c)); el.className = [...set].join(" "); },
      remove: (...cs) => { el.className = el.className.split(/\s+/).filter((c) => c && !cs.includes(c)).join(" "); },
      toggle: (c, force) => { const on = force ?? !el.classList.contains(c); if (on) el.classList.add(c); else el.classList.remove(c); return on; },
    };
  }
  getAttribute(n) { return this._attrs.has(n) ? this._attrs.get(n) : null; }
  setAttribute(n, v) { this._attrs.set(n, String(v)); }
  hasAttribute(n) { return this._attrs.has(n); }
  removeAttribute(n) { this._attrs.delete(n); }
  get className() { return this.getAttribute("class") ?? ""; }
  set className(v) { this.setAttribute("class", v); }
  get id() { return this.getAttribute("id") ?? ""; }
  set id(v) { this.setAttribute("id", v); }
  get hidden() { return this.hasAttribute("hidden"); }
  set hidden(v) { if (v) this.setAttribute("hidden", ""); else this.removeAttribute("hidden"); }
  get children() { return this.childNodes.filter((n) => n.nodeType === 1); }
  get firstElementChild() { return this.children[0] ?? null; }
  get parentElement() { return this.parentNode && this.parentNode.nodeType === 1 ? this.parentNode : null; }
  get isConnected() {
    let n = this;
    while (n.parentNode) n = n.parentNode;
    return n === this.ownerDocument;
  }
  get textContent() { return this.childNodes.map((n) => n.textContent).join(""); }
  set textContent(v) { this._detachAll(); if (v) this._insert(this.childNodes.length, [String(v)]); }
  set innerHTML(v) { this._detachAll(); this.innerHTMLSet = String(v); }
  get innerHTML() { return this.innerHTMLSet; }
  _detachAll() { for (const n of this.childNodes) n.parentNode = null; this.childNodes = []; }
  _insert(at, nodes) {
    const list = nodes.map((n) => (typeof n === "string" ? new Text(n) : n));
    for (const n of list) n.remove?.();
    for (const n of list) n.parentNode = this;
    this.childNodes.splice(at, 0, ...list);
  }
  remove() {
    if (!this.parentNode) return;
    const kids = this.parentNode.childNodes;
    kids.splice(kids.indexOf(this), 1);
    this.parentNode = null;
  }
  append(...nodes) { this._insert(this.childNodes.length, nodes); }
  prepend(...nodes) { this._insert(0, nodes); }
  after(...nodes) {
    const p = this.parentNode;
    if (!p) return;
    // take the new nodes out first, so the index is this element's index without them
    const list = nodes.map((n) => (typeof n === "string" ? new Text(n) : n));
    for (const n of list) n.remove?.();
    p._insert(p.childNodes.indexOf(this) + 1, list);
  }
  contains(other) {
    for (let n = other; n; n = n.parentNode) if (n === this) return true;
    return false;
  }
  matches(sel) { return matches(this, sel); }
  closest(sel) {
    for (let n = this; n && n.nodeType === 1; n = n.parentNode) if (matches(n, sel)) return n;
    return null;
  }
  *_descendants() {
    for (const c of this.children) { yield c; yield* c._descendants(); }
  }
  querySelector(sel) { for (const d of this._descendants()) if (matches(d, sel)) return d; return null; }
  querySelectorAll(sel) { return [...this._descendants()].filter((d) => matches(d, sel)); }
  getBoundingClientRect() { return { ...this._rect }; }
  focus() { this.ownerDocument._focus(this); }
  blur() { if (this.ownerDocument.activeElement === this) this.ownerDocument._focus(this.ownerDocument.body); }
  get _focusable() { return FOCUSABLE.has(this.localName) || this.hasAttribute("tabindex"); }
}
for (const p of REFLECTED) {
  Object.defineProperty(MiniElement.prototype, p, {
    get() { return this.getAttribute(p) ?? ""; },
    set(v) { this.setAttribute(p, v); },
  });
}

export class MiniDocument extends Target {
  constructor() {
    super();
    this.nodeType = 9;
    this.parentNode = null;
    this.documentElement = new MiniElement(this, "html");
    this.documentElement.parentNode = this;
    this.documentElement.clientWidth = 1440;
    this.body = new MiniElement(this, "body");
    this.documentElement.append(this.body);
    this.activeElement = this.body;
  }
  createElement(tag) { return new MiniElement(this, tag); }
  querySelector(sel) { return this.documentElement.matches(sel) ? this.documentElement : this.documentElement.querySelector(sel); }
  querySelectorAll(sel) { return this.documentElement.querySelectorAll(sel); }
  getElementById(id) { return this.querySelector(`#${id}`); }
  /** Dispatch on a target: the target, then its ancestors up to the document (when the event bubbles). */
  dispatch(target, e) {
    e.target = target;
    const path = [target];
    if (e.bubbles) for (let n = target.parentNode; n; n = n.parentNode) path.push(n);
    for (const node of path) { node._fire(e); if (e._stopped) break; }
    return !e.defaultPrevented;
  }
  _focus(el) {
    const prev = this.activeElement;
    if (prev === el) return;
    this.activeElement = el;
    if (prev && prev !== this.body) this.dispatch(prev, new MiniEvent("focusout", { bubbles: true, relatedTarget: el === this.body ? null : el }));
    if (el !== this.body) this.dispatch(el, new MiniEvent("focusin", { bubbles: true, relatedTarget: prev === this.body ? null : prev }));
  }
}

/** A window whose timers and animation frames run only when the test moves the clock (advance) or the frames. */
export class MiniWindow extends Target {
  constructor({ reducedMotion = false } = {}) {
    super();
    this.now = 0;
    this._timers = new Map();
    this._frames = [];
    this._next = 1;
    this._reduced = reducedMotion;
  }
  matchMedia(q) { return { matches: /prefers-reduced-motion: reduce/.test(q) ? this._reduced : false, media: q }; }
  setTimeout(fn, ms = 0) { const id = this._next++; this._timers.set(id, { fn, at: this.now + ms }); return id; }
  clearTimeout(id) { this._timers.delete(id); }
  requestAnimationFrame(fn) { this._frames.push(fn); return this._frames.length; }
  /** Run the animation frames queued so far (and any they queue, up to a few rounds). */
  frames(rounds = 4) {
    for (let i = 0; i < rounds && this._frames.length; i++) {
      const now = this._frames.splice(0);
      for (const fn of now) fn(this.now);
    }
  }
  /** Move the clock on, running every timer that falls due, in order. */
  advance(ms) {
    const until = this.now + ms;
    for (;;) {
      const due = [...this._timers].filter(([, t]) => t.at <= until).sort((a, b) => a[1].at - b[1].at)[0];
      if (!due) break;
      this._timers.delete(due[0]);
      this.now = due[1].at;
      due[1].fn();
    }
    this.now = until;
  }
  dispatch(e) { e.target = this; this._fire(e); }
}

/** What a person does: a click focuses what it lands on (if it can take focus), then clicks it. */
export function makeUser(doc) {
  return {
    click(el, init = {}) {
      if (el._focusable) doc._focus(el);
      else if (doc.activeElement !== doc.body) doc._focus(doc.body);
      return doc.dispatch(el, new MiniEvent("click", { bubbles: true, ...init }));
    },
    /** Focus moving to an element, as Tab or Shift+Tab moves it. */
    tabTo(el) { doc._focus(el); },
    key(key, init = {}) { return doc.dispatch(doc.activeElement, new MiniEvent("keydown", { bubbles: true, key, ...init })); },
  };
}
