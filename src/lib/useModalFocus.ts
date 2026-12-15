import { useEffect, useRef } from 'react';
import { AccessibilityInfo, findNodeHandle, Platform } from 'react-native';

/**
 * Moves screen-reader accessibility focus into a modal heading/close button on open
 * and attempts to restore focus to the trigger ref on close.
 */
export function useModalFocus(
  visible: boolean,
  triggerRef?: React.RefObject<any>
) {
  const targetRef = useRef<any>(null);
  const wasVisible = useRef(false);

  useEffect(() => {
    if (visible && !wasVisible.current) {
      wasVisible.current = true;
      const timer = setTimeout(() => {
        try {
          if (Platform.OS !== 'web' && targetRef.current) {
            const tag = findNodeHandle(targetRef.current);
            if (tag) {
              AccessibilityInfo.setAccessibilityFocus(tag);
            }
          }
        } catch {
          // Safe no-op in tests or environments without native node handles
        }
      }, 150);
      return () => clearTimeout(timer);
    }

    if (!visible && wasVisible.current) {
      wasVisible.current = false;
      const timer = setTimeout(() => {
        try {
          if (Platform.OS !== 'web' && triggerRef?.current) {
            const tag = findNodeHandle(triggerRef.current);
            if (tag) {
              AccessibilityInfo.setAccessibilityFocus(tag);
            }
          }
        } catch {
          // Safe no-op
        }
      }, 150);
      return () => clearTimeout(timer);
    }
  }, [visible, triggerRef]);

  return targetRef;
}
