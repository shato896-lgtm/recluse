// 長押しで並べ替えられるカードの列（ホームのパズルのようなカード）。
// 長押し（0.45秒・指をほとんど動かさない）で持ち上がり、上下に動かして離すと並びが決まる。
// 長押しの前に指が動いたら、ふつうのスクロールとして扱う。
import { Children, cloneElement, isValidElement, useEffect, useRef, useState, type ReactElement, type ReactNode } from 'react';

const HOLD_MS = 450;
const SLOP = 8;

interface Drag {
  id: string;
  index: number;
  startY: number;
  dy: number;
  tops: number[];
  heights: number[];
  over: number;
}

export function Reorder({ ids, onChange, children, className = 'joined' }: { ids: string[]; onChange: (ids: string[]) => void; children: ReactNode; className?: string }) {
  const [drag, setDrag] = useState<Drag | null>(null);
  const dragRef = useRef<Drag | null>(null);
  const pending = useRef<{ id: string; x: number; y: number; timer: number } | null>(null);
  const els = useRef(new Map<string, HTMLElement>());
  const suppressClick = useRef(false);
  dragRef.current = drag;

  const cancelPending = () => {
    if (pending.current) window.clearTimeout(pending.current.timer);
    pending.current = null;
  };

  useEffect(() => {
    const move = (e: PointerEvent) => {
      const d = dragRef.current;
      if (!d) {
        const p = pending.current;
        if (p && Math.hypot(e.clientX - p.x, e.clientY - p.y) > SLOP) cancelPending();
        return;
      }
      const dy = e.clientY - d.startY;
      // 持ち上げたカードの真ん中が、どのカードの真ん中を越えたか
      const center = d.tops[d.index] + d.heights[d.index] / 2 + dy;
      let over = 0;
      for (let i = 0; i < d.tops.length; i++) if (center > d.tops[i] + d.heights[i] / 2) over = i;
      setDrag({ ...d, dy, over });
    };
    const up = () => {
      cancelPending();
      const d = dragRef.current;
      if (!d) return;
      if (d.over !== d.index) {
        const next = ids.filter((x) => x !== d.id);
        next.splice(d.over, 0, d.id);
        onChange(next);
      }
      suppressClick.current = true;
      window.setTimeout(() => (suppressClick.current = false), 50);
      setDrag(null);
    };
    // 持ち上げている間は、画面がスクロールしないようにする
    const touchmove = (e: TouchEvent) => {
      if (dragRef.current) e.preventDefault();
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    window.addEventListener('touchmove', touchmove, { passive: false });
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      window.removeEventListener('touchmove', touchmove);
    };
  }, [ids, onChange]);

  const start = (id: string, y: number) => {
    pending.current = null;
    const rects = ids.map((x) => els.current.get(x)?.getBoundingClientRect());
    if (rects.some((r) => !r)) return;
    const index = ids.indexOf(id);
    navigator.vibrate?.(12);
    setDrag({ id, index, startY: y, dy: 0, tops: rects.map((r) => r!.top), heights: rects.map((r) => r!.height), over: index });
  };

  // 持ち上げたカード以外は、空いた場所へずれる
  const shift = (i: number) => {
    if (!drag || i === drag.index) return 0;
    const h = drag.heights[drag.index];
    if (drag.over > drag.index && i > drag.index && i <= drag.over) return -h;
    if (drag.over < drag.index && i < drag.index && i >= drag.over) return h;
    return 0;
  };

  const items = Children.toArray(children).filter(isValidElement) as ReactElement<Record<string, unknown>>[];
  return (
    <div
      className={`${className} reorder ${drag ? 'reordering' : ''}`}
      onClickCapture={(e) => {
        if (suppressClick.current) {
          e.preventDefault();
          e.stopPropagation();
        }
      }}
    >
      {items.map((el, i) => {
        const id = ids[i];
        const lifted = drag?.id === id;
        const style = {
          ...((el.props.style as object) ?? {}),
          transform: lifted ? `translateY(${drag!.dy}px) scale(1.03) rotate(-1deg)` : shift(i) ? `translateY(${shift(i)}px)` : undefined,
          transition: lifted ? 'none' : 'transform 0.18s ease',
          zIndex: lifted ? 20 : (el.props.style as { zIndex?: number } | undefined)?.zIndex,
        };
        return cloneElement(el, {
          key: id,
          ref: (node: HTMLElement | null) => {
            if (node) els.current.set(id, node);
            else els.current.delete(id);
          },
          style,
          'data-lifted': lifted ? 'true' : undefined,
          onPointerDown: (e: React.PointerEvent) => {
            if (e.button !== 0) return;
            cancelPending();
            const y = e.clientY;
            pending.current = { id, x: e.clientX, y, timer: window.setTimeout(() => start(id, y), HOLD_MS) };
          },
          onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
        });
      })}
    </div>
  );
}
