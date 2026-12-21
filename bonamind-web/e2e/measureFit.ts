import type { Page } from '@playwright/test';

export interface FitProblem {
  kind: 'sideways-scroll' | 'cut-off' | 'covered';
  what: string;
  detail: string;
}

/**
 * Finds what a person could not reach or read at the current window size:
 *
 * - `sideways-scroll`: the page itself scrolls horizontally;
 * - `cut-off`: text or a control sticks out of the window, or out of a
 *   clipping box, where no amount of scrolling brings it back;
 * - `covered`: a control that stays under something else (a bottom bar, a
 *   floating button) even after scrolling to it.
 *
 * Content inside its own horizontal scroller (tabs, tables) is reachable and
 * so is fine. Truncation with an ellipsis is a deliberate choice, also fine.
 */
export async function measureFit(page: Page): Promise<FitProblem[]> {
  return page.evaluate(async () => {
    type Rect = { left: number; top: number; right: number; bottom: number };
    const problems: { kind: 'sideways-scroll' | 'cut-off' | 'covered'; what: string; detail: string }[] = [];
    const root = document.documentElement;
    const vw = root.clientWidth;
    const vh = window.innerHeight;
    const SLACK = 2;

    const label = (el: Element) => {
      const text = (el.getAttribute('aria-label') || el.textContent || el.getAttribute('placeholder') || '').trim().replace(/\s+/g, ' ');
      const cls = typeof el.className === 'string' ? el.className.split(/\s+/).slice(0, 4).join('.') : '';
      return `<${el.tagName.toLowerCase()}${cls ? ` .${cls}` : ''}> "${text.slice(0, 50)}"`;
    };

    const pageOverflow = Math.max(root.scrollWidth, document.body.scrollWidth) - vw;
    const rootStyle = getComputedStyle(root);
    const bodyStyle = getComputedStyle(document.body);
    const pageClipsX = [rootStyle, bodyStyle].some((s) => s.overflowX === 'hidden' || s.overflowX === 'clip');
    if (pageOverflow > SLACK && !pageClipsX) {
      problems.push({ kind: 'sideways-scroll', what: 'page', detail: `${pageOverflow}px wider than the ${vw}px window` });
    }

    // The app scrolls inside a panel, not the page, so a too-wide card makes
    // that panel slide sideways while the page itself looks fine.
    for (const el of document.querySelectorAll('body *')) {
      const over = el.scrollWidth - el.clientWidth;
      if (over <= SLACK || !/auto|scroll/.test(getComputedStyle(el).overflowX)) continue;
      const isPanel = el.matches('main, [role="main"], [role="dialog"]') || (el.clientHeight > vh * 0.5 && el.scrollHeight > el.clientHeight);
      if (isPanel && el.clientWidth > 0) {
        problems.push({ kind: 'sideways-scroll', what: label(el), detail: `${over}px wider than its panel` });
      }
    }

    const visible = (el: Element) => {
      if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true, contentVisibilityAuto: true })) return false;
      if (el.closest('[aria-hidden="true"], [inert], .sr-only, svg, noscript, [data-sonner-toaster]')) return false;
      return true;
    };

    /**
     * Follows a box up through its ancestors. Returns how far it sticks out
     * of a clipping ancestor or the window, in a direction nothing scrolls.
     */
    const cutOff = (el: Element, rect: Rect): string | null => {
      let box: Rect = { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom };
      let node: Element | null = el;
      let position = getComputedStyle(el).position;
      let scrollsY = false;
      while (node && node !== document.body && node !== root) {
        const parent: Element | null = node.parentElement;
        if (!parent || parent === document.body || parent === root) break;
        const style = getComputedStyle(parent);
        const contains = style.position !== 'static' || style.transform !== 'none' || style.filter !== 'none' || style.backdropFilter !== 'none' || style.contain.includes('paint') || style.contain.includes('layout');
        if (position === 'fixed' && !(style.transform !== 'none' || style.filter !== 'none' || style.backdropFilter !== 'none')) { node = parent; continue; }
        if (position === 'absolute' && !contains) { node = parent; continue; }
        const p = parent.getBoundingClientRect();
        const clipX = style.overflowX !== 'visible';
        const clipY = style.overflowY !== 'visible';
        const scrollX = /auto|scroll/.test(style.overflowX) && parent.scrollWidth > parent.clientWidth;
        const scrollY = /auto|scroll/.test(style.overflowY) && parent.scrollHeight > parent.clientHeight;
        if (clipX) {
          if (scrollX) {
            // Before the start of a scroller is as lost as beyond a hidden edge.
            if (box.left + parent.scrollLeft < p.left - SLACK) return `${Math.round(p.left - box.left - parent.scrollLeft)}px before the start of ${label(parent)}`;
            box = { ...box, left: p.left, right: p.right };
          } else if (style.textOverflow !== 'ellipsis') {
            const out = Math.max(p.left - box.left, box.right - p.right);
            if (out > SLACK) return `${Math.round(out)}px outside ${label(parent)} horizontally`;
          } else {
            box = { ...box, left: Math.max(box.left, p.left), right: Math.min(box.right, p.right) };
          }
        }
        if (clipY) {
          if (scrollY) {
            if (box.top + parent.scrollTop < p.top - SLACK) return `${Math.round(p.top - box.top - parent.scrollTop)}px above the start of ${label(parent)}`;
            box = { ...box, top: p.top, bottom: p.bottom };
            scrollsY = true;
          } else if (!(style.getPropertyValue('-webkit-line-clamp') && style.getPropertyValue('-webkit-line-clamp') !== 'none')) {
            const out = Math.max(p.top - box.top, box.bottom - p.bottom);
            // Tight line heights make the glyph box taller than its line; that
            // overhang is empty space, not lost text.
            if (out > Math.max(SLACK + 2, 0.25 * parseFloat(getComputedStyle(el).fontSize))) return `${Math.round(out)}px outside ${label(parent)} vertically`;
          } else {
            box = { ...box, top: Math.max(box.top, p.top), bottom: Math.min(box.bottom, p.bottom) };
          }
        }
        position = style.position;
        node = parent;
      }
      const outX = Math.max(-box.left, box.right - vw);
      if (outX > SLACK) return `${Math.round(outX)}px outside the window horizontally`;
      const pageScrolls = position !== 'fixed' && !scrollsY && bodyStyle.overflowY !== 'hidden' && rootStyle.overflowY !== 'hidden';
      const outTop = -(box.top + (pageScrolls ? window.scrollY : 0));
      if (outTop > SLACK) return `${Math.round(outTop)}px above the top of the window`;
      if (!pageScrolls && box.bottom - vh > SLACK + 2) return `${Math.round(box.bottom - vh)}px below the bottom of the window`;
      return null;
    };

    const seen = new Set<string>();
    const add = (kind: 'cut-off' | 'covered', el: Element, detail: string) => {
      const what = label(el);
      if (seen.has(kind + what)) return;
      seen.add(kind + what);
      problems.push({ kind, what, detail });
    };

    // Text
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    const bodyOnly = new Set<Element>();
    while (walker.nextNode()) {
      const text = walker.currentNode;
      const el = text.parentElement;
      if (!el || !text.textContent?.trim() || bodyOnly.has(el) || /^(SCRIPT|STYLE|OPTION|TITLE)$/.test(el.tagName) || !visible(el)) continue;
      bodyOnly.add(el);
      range.selectNodeContents(text);
      let r: Rect & { width: number; height: number } = range.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) continue;
      const own = getComputedStyle(el);
      // Text that scrolls inside its own box is as reachable as the box.
      if (/auto|scroll/.test(own.overflowY) && el.scrollHeight > el.clientHeight) {
        const b = el.getBoundingClientRect();
        if (r.top + el.scrollTop >= b.top - SLACK) r = b;
      }
      if (own.overflowX !== 'visible' && own.textOverflow === 'ellipsis') continue;
      if (own.overflowY !== 'visible' && own.getPropertyValue('-webkit-line-clamp') !== 'none') continue;
      if (el.closest('[data-decorative], .marquee')) continue;
      const why = cutOff(text.parentElement!, r);
      if (why) add('cut-off', el, why);
    }

    // Controls
    const controls = [...document.querySelectorAll<HTMLElement>('button, a[href], input:not([type="hidden"]), textarea, select, [role="button"], [role="tab"], [role="switch"]')]
      .filter((el) => visible(el) && !(el as HTMLButtonElement).disabled);
    const scrollTops = [...document.querySelectorAll('*')].filter((e) => e.scrollTop > 0).map((e) => [e, e.scrollTop] as const);
    const dialog = [...document.querySelectorAll('[role="dialog"], [aria-modal="true"]')].filter(visible).pop();
    for (const el of controls) {
      if (dialog && !dialog.contains(el)) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) continue;
      const why = cutOff(el, r);
      if (why) { add('cut-off', el, why); continue; }
      if (getComputedStyle(el).pointerEvents === 'none') continue;
      el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' as ScrollBehavior });
      const now = el.getBoundingClientRect();
      const x = Math.min(Math.max(now.left + now.width / 2, 1), vw - 1);
      const y = Math.min(Math.max(now.top + now.height / 2, 1), vh - 1);
      const hit = document.elementFromPoint(x, y);
      const label_ = el.closest('label');
      if (hit && hit !== el && !el.contains(hit) && !hit.contains(el) && !(label_ && label_.contains(hit))) {
        add('covered', el, `covered by ${label(hit)}`);
      }
    }
    window.scrollTo(0, 0);
    for (const e of document.querySelectorAll('*')) if (e.scrollTop > 0) e.scrollTop = 0;
    for (const [e, top] of scrollTops) e.scrollTop = top;
    return problems;
  });
}
