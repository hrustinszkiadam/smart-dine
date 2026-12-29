import { useEffect, useState } from 'react';

const RETURN_MS = 15_000;

/** Counts the children of a sideways scrolling list that are cut off or beyond either edge. */
export function useHiddenCount(list: HTMLElement | null) {
  const [older, setOlder] = useState(0);
  const [newer, setNewer] = useState(0);

  useEffect(() => {
    if (!list) return;

    function count(rail: HTMLElement) {
      const start = rail.scrollLeft;
      const end = start + rail.clientWidth;
      const items = [...rail.children] as HTMLElement[];
      setOlder(items.filter((item) => item.offsetLeft < start - 1).length);
      setNewer(
        items.filter((item) => item.offsetLeft + item.offsetWidth > end + 1)
          .length,
      );
    }

    const onChange = () => count(list);
    const sizes = new ResizeObserver(onChange);
    const observeAll = () => {
      sizes.observe(list);
      for (const item of list.children) sizes.observe(item);
      onChange();
    };
    const children = new MutationObserver(observeAll);
    children.observe(list, { childList: true });
    observeAll();
    list.addEventListener('scroll', onChange, { passive: true });
    return () => {
      sizes.disconnect();
      children.disconnect();
      list.removeEventListener('scroll', onChange);
    };
  }, [list]);

  return list ? { older, newer } : { older: 0, newer: 0 };
}

/** Scrolls the list back to its start once nobody has used the screen for a while. */
export function useReturnToStart(list: HTMLElement | null) {
  useEffect(() => {
    if (!list) return;

    let timer: ReturnType<typeof setTimeout>;
    const wait = () => {
      clearTimeout(timer);
      timer = setTimeout(() => list.scrollTo({ left: 0 }), RETURN_MS);
    };
    const inputs = ['pointerdown', 'keydown', 'wheel'];
    for (const input of inputs) window.addEventListener(input, wait);
    list.addEventListener('scroll', wait, { passive: true });
    return () => {
      clearTimeout(timer);
      for (const input of inputs) window.removeEventListener(input, wait);
      list.removeEventListener('scroll', wait);
    };
  }, [list]);
}
