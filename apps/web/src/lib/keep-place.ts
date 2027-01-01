/**
 * S0, Done-when 7: Back puts a person back at the line where they left. The shells are bound to the
 * window and their panes scroll inside them, so the browser's own restore (the window's scroll) does
 * not reach them. This keeps the scroll of every scrolled box per history entry (Next.js gives each
 * entry a key) and, when Back or Forward returns to an entry, sets them again as the page fills in.
 * It reads no timer: it listens to scroll and, after a return, works frame by frame for at most 3 s
 * or until the person scrolls themselves.
 */
import type { NextRouter } from "next/router";

const STORE = "nimbus.place";
const ADDRESS = "at:"; // the key prefix of a place kept by address
let loadRestored = false;
type Kept = Record<string, { path: string; top: number; left: number }[]>;

function read(): Kept {
  try { return JSON.parse(sessionStorage.getItem(STORE) || "{}") as Kept; } catch { return {}; }
}
function write(k: Kept) {
  try {
    const keys = Object.keys(k);
    for (const old of keys.slice(0, Math.max(0, keys.length - 120))) delete k[old];
    sessionStorage.setItem(STORE, JSON.stringify(k));
  } catch { /* private mode: Back still works, only without its place */ }
}
const entry = () => (window.history.state as { key?: string } | null)?.key || "";

function pathOf(el: Element): string {
  if (el === document.scrollingElement) return "document";
  const parts: string[] = [];
  for (let e: Element | null = el; e && e !== document.body; e = e.parentElement) {
    const p: Element | null = e.parentElement;
    parts.unshift(`${e.tagName.toLowerCase()}:${p ? Array.prototype.indexOf.call(p.children, e) : 0}`);
  }
  return parts.join("/");
}
function find(path: string): Element | null {
  if (path === "document") return document.scrollingElement;
  let e: Element | null = document.body;
  for (const part of path.split("/")) {
    const [tag, i] = part.split(":");
    const next: Element | undefined = e ? e.children[Number(i)] : undefined;
    if (!next || next.tagName.toLowerCase() !== tag) return null;
    e = next;
  }
  return e;
}

export function keepPlace(router: Pick<NextRouter, "beforePopState" | "events">): () => void {
  if (typeof window === "undefined") return () => {};
  if ("scrollRestoration" in window.history) window.history.scrollRestoration = "manual";
  let queued = false;
  let restoring = 0;
  // From the moment Back or Forward starts until its place is set again, nothing is saved: the page
  // that leaves can shrink the document first, and the browser's clamp to 0 would be saved over the
  // place kept for the entry being returned to.
  let holding = false;
  const save = () => {
    queued = false;
    if (restoring || holding) return;
    const key = entry();
    if (!key) return;
    const boxes: Kept[string] = [];
    const doc = document.scrollingElement;
    if (doc && (doc.scrollTop || doc.scrollLeft)) boxes.push({ path: "document", top: doc.scrollTop, left: doc.scrollLeft });
    document.body.querySelectorAll("*").forEach((el) => {
      if (el.scrollTop > 0 || el.scrollLeft > 0) boxes.push({ path: pathOf(el), top: el.scrollTop, left: el.scrollLeft });
    });
    const k = read();
    k[key] = boxes;
    // also by address: a page the browser loads afresh by Back (after a plain link) has a new entry
    // key, and only its address leads back to the place it was left at
    k[ADDRESS + location.pathname + location.search] = boxes;
    write(k);
  };
  const onScroll = () => {
    if (!queued) { queued = true; requestAnimationFrame(save); }
  };
  let popped = false;
  router.beforePopState(() => { popped = true; holding = true; return true; });
  const onError = () => { popped = false; holding = false; };
  const stopOnTouch = () => { restoring = 0; };
  const onDone = () => {
    if (!popped) return;
    popped = false;
    restore(read()[entry()] || []);
  };
  function restore(boxes: Kept[string]) {
    holding = false; // from here `restoring` holds the saves until the place is set
    if (!boxes.length) return;
    const started = performance.now();
    const run = ++restoring;
    const step = () => {
      if (restoring !== run) return;
      let left = 0;
      for (const b of boxes) {
        const el = find(b.path);
        if (!el) { left++; continue; }
        if (Math.abs(el.scrollTop - b.top) > 1) el.scrollTop = b.top;
        if (Math.abs(el.scrollLeft - b.left) > 1) el.scrollLeft = b.left;
        if (Math.abs(el.scrollTop - b.top) > 1 || Math.abs(el.scrollLeft - b.left) > 1) left++;
      }
      if (left && performance.now() - started < 3000) requestAnimationFrame(step);
      else restoring = 0;
    };
    requestAnimationFrame(step);
  }
  // A page the browser loaded afresh by Back or Forward (a plain link led away from it): its place
  // by address, once per load.
  if (!loadRestored) {
    loadRestored = true;
    const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
    if (nav && nav.type === "back_forward") {
      holding = true;
      restore(read()[ADDRESS + location.pathname + location.search] || []);
    }
  }
  document.addEventListener("scroll", onScroll, { capture: true, passive: true });
  window.addEventListener("wheel", stopOnTouch, { passive: true });
  window.addEventListener("touchstart", stopOnTouch, { passive: true });
  window.addEventListener("keydown", stopOnTouch);
  router.events.on("routeChangeComplete", onDone);
  router.events.on("routeChangeError", onError);
  router.events.on("hashChangeComplete", onError);
  return () => {
    document.removeEventListener("scroll", onScroll, { capture: true } as EventListenerOptions);
    window.removeEventListener("wheel", stopOnTouch);
    window.removeEventListener("touchstart", stopOnTouch);
    window.removeEventListener("keydown", stopOnTouch);
    router.events.off("routeChangeComplete", onDone);
    router.events.off("routeChangeError", onError);
    router.events.off("hashChangeComplete", onError);
    router.beforePopState(() => true);
  };
}
