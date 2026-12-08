import { useEffect } from 'preact/hooks';

export function useDebouncedEffect(
  effect: () => void | (() => void),
  deps: unknown[],
  delay: number
): void {
  useEffect(() => {
    const t = setTimeout(effect, delay);
    return () => clearTimeout(t);
  }, [...deps, delay]);
}
