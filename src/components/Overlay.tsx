import { useState, useEffect, useRef } from 'preact/hooks';
import type { ComponentChildren } from 'preact';

const PANEL_WIDTH = 420;
const PANEL_MIN_VISIBLE_HEIGHT = 60;
const RIGHT_MARGIN = 20;

interface Props {
  minimized: boolean;
  onMinimize: () => void;
  onClose: () => void;
  children: ComponentChildren;
}

export function Overlay({ minimized, onMinimize, onClose, children }: Props) {
  const [pos, setPos] = useState(() => ({
    x: Math.max(0, window.innerWidth - PANEL_WIDTH - RIGHT_MARGIN),
    y: 20,
  }));
  const dragRef = useRef<{
    px: number;
    py: number;
    ox: number;
    oy: number;
    pointerId: number;
  } | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onResize = () => {
      setPos(prev => ({
        x: Math.max(0, Math.min(window.innerWidth - PANEL_WIDTH, prev.x)),
        y: Math.max(0, Math.min(window.innerHeight - PANEL_MIN_VISIBLE_HEIGHT, prev.y)),
      }));
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const onPointerDown = (e: PointerEvent) => {
    const target = e.currentTarget as HTMLElement;
    target.setPointerCapture(e.pointerId);
    dragRef.current = {
      px: e.clientX,
      py: e.clientY,
      ox: pos.x,
      oy: pos.y,
      pointerId: e.pointerId,
    };
  };

  const onPointerMove = (e: PointerEvent) => {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    const dx = e.clientX - d.px;
    const dy = e.clientY - d.py;
    setPos({
      x: Math.max(0, Math.min(window.innerWidth - PANEL_WIDTH, d.ox + dx)),
      y: Math.max(0, Math.min(window.innerHeight - PANEL_MIN_VISIBLE_HEIGHT, d.oy + dy)),
    });
  };

  const onPointerUp = (e: PointerEvent) => {
    const target = e.currentTarget as HTMLElement;
    if (target.hasPointerCapture(e.pointerId)) {
      target.releasePointerCapture(e.pointerId);
    }
    dragRef.current = null;
  };

  return (
    <div ref={panelRef} class="ifa-overlay" style={{ left: `${pos.x}px`, top: `${pos.y}px` }}>
      <div
        class="ifa-title-bar"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        style={{ touchAction: 'none' }}
      >
        <span class="ifa-title-bar__title">IFA</span>
        <div class="ifa-title-bar__actions">
          <button
            class="ifa-title-btn"
            onClick={onMinimize}
            title={minimized ? 'Restore' : 'Minimize'}
            aria-label={minimized ? 'Restore' : 'Minimize'}
          >
            {minimized ? '+' : '-'}
          </button>
          <button
            class="ifa-title-btn ifa-title-btn--close"
            onClick={onClose}
            title="Close"
            aria-label="Close"
          >
            x
          </button>
        </div>
      </div>

      {!minimized && <div class="ifa-overlay__content">{children}</div>}
    </div>
  );
}
