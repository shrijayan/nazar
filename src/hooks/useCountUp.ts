import { useEffect, useRef, useState } from 'react';
import { Animated, Easing } from 'react-native';

/** Eases the shown number towards `target` so totals visibly move when a meal lands. */
export function useCountUp(target: number, ms = 600): number {
  const [shown, setShown] = useState(target);
  const from = useRef(target);

  useEffect(() => {
    if (from.current === target) return;
    const value = new Animated.Value(from.current);
    const id = value.addListener((v) => setShown(v.value));
    // The JS driver is needed: the value is read back into text, not a native style.
    Animated.timing(value, { toValue: target, duration: ms, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start(() => {
      from.current = target;
      setShown(target);
    });
    return () => {
      value.removeListener(id);
      value.stopAnimation();
      from.current = target;
    };
  }, [target, ms]);

  return shown;
}
