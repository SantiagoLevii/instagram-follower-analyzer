import { useState, useEffect, useRef, useMemo } from 'preact/hooks';
import {
  Virtualizer,
  observeElementRect,
  observeElementOffset,
  elementScroll,
  type VirtualItem as TVVirtualItem,
} from '@tanstack/virtual-core';

export type VirtualItem = TVVirtualItem;

export function useVirtualList(params: {
  count: number;
  estimateSize: number;
  overscan?: number;
  getScrollElement: () => HTMLElement | null;
}) {
  const { count, estimateSize, overscan = 5, getScrollElement } = params;
  const [items, setItems] = useState<VirtualItem[]>([]);
  const [totalSize, setTotalSize] = useState(0);
  const virtualizerRef = useRef<Virtualizer<HTMLElement, Element> | null>(null);

  const config = useMemo(
    () => ({
      count,
      estimateSize: () => estimateSize,
      overscan,
      getScrollElement,
      observeElementRect,
      observeElementOffset,
      scrollToFn: elementScroll,
      onChange: (vz: Virtualizer<HTMLElement, Element>) => {
        setItems(vz.getVirtualItems());
        setTotalSize(vz.getTotalSize());
      },
    }),
    [count, estimateSize, overscan, getScrollElement]
  );

  useEffect(() => {
    const scroller = getScrollElement();
    if (!scroller) return;
    const vz = new Virtualizer(config);
    virtualizerRef.current = vz;
    const cleanup = vz._didMount();
    vz._willUpdate();
    setItems(vz.getVirtualItems());
    setTotalSize(vz.getTotalSize());
    return () => {
      cleanup();
      virtualizerRef.current = null;
    };
  }, [config, getScrollElement]);

  useEffect(() => {
    virtualizerRef.current?.setOptions(config);
    virtualizerRef.current?._willUpdate();
  }, [config]);

  return { items, totalSize };
}
