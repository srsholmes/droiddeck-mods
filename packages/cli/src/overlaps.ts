/**
 * For pages that mark their pictures with data-icon: pictures over text, texts over each other, and anything outside the
 * screen that no list can scroll to. Letters inside a picture belong to it; data-over marks something laid on a picture on
 * purpose. Lines are taken a little smaller than their boxes, which are taller than the letters.
 */
export const FIND_OVERLAPS = `(() => {
  const icons = [...document.querySelectorAll("[data-icon]")];
  if (!icons.length) return [];
  const seen = (el) => el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true });
  const listOf = (el) => { for (; el; el = el.parentElement) if (/auto|scroll/.test(getComputedStyle(el).overflowY)) return el; return null; };
  // Within one list everything counts, also below the fold. Against the rest of the page only what the list shows does.
  const place = (thing) => {
    let { t: top, b: bottom } = thing;
    const list = listOf(thing.el);
    for (let p = list; p; p = listOf(p.parentElement)) { const r = p.getBoundingClientRect(); top = Math.max(top, r.top); bottom = Math.min(bottom, r.bottom); }
    return { ...thing, list, top, bottom };
  };
  const things = icons.filter(seen).map((el) => { const r = el.getBoundingClientRect(); return place({ el, icon: true, name: "a picture", l: r.left, t: r.top, r: r.right, b: r.bottom }); });
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let node; (node = walk.nextNode()); ) {
    const el = node.parentElement, text = node.data.trim();
    if (!text || !seen(el) || el.closest("[data-over], script, style")) continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    for (const r of range.getClientRects()) {
      const cut = r.height * 0.22;
      things.push(place({ el, node, name: '"' + text.slice(0, 40) + '"', l: r.left + 1, t: r.top + cut, r: r.right - 1, b: r.bottom - cut }));
    }
  }
  const out = new Set();
  things.forEach((a, i) => {
    if (a.r <= a.l || a.b <= a.t) return;
    if (a.l < -1 || a.r > innerWidth + 1 || (!a.list && (a.t < -1 || a.b > innerHeight + 1))) out.add(a.name + " is partly outside the screen");
    for (const b of things.slice(i + 1)) {
      if (a.node && a.node === b.node) continue;
      if (a.el.contains(b.el) && a.icon || b.el.contains(a.el) && b.icon) continue;
      const high = a.list === b.list ? Math.min(a.b, b.b) - Math.max(a.t, b.t) : Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      if (Math.min(a.r, b.r) - Math.max(a.l, b.l) > 2 && high > 2) out.add(a.name + " and " + b.name + " overlap");
    }
  });
  return [...out];
})()`;
