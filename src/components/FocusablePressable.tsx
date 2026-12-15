import React, { useState } from 'react';
import {
  Pressable,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { palette } from '../theme/tokens';

export const focusRingStyle: ViewStyle = {
  borderWidth: 2,
  borderColor: palette.focusRing,
};

interface FocusablePressableProps extends Omit<PressableProps, 'style'> {
  style?:
    | StyleProp<ViewStyle>
    | ((state: { pressed: boolean; focused: boolean }) => StyleProp<ViewStyle>);
  showFocusRing?: boolean;
}

/**
 * Pressable with a visible high-contrast non-blue focus indicator for keyboard
 * and switch-access users.
 */
export function FocusablePressable({
  style,
  showFocusRing = true,
  onFocus,
  onBlur,
  children,
  ...rest
}: FocusablePressableProps) {
  const [focused, setFocused] = useState(false);

  return (
    <Pressable
      {...rest}
      onFocus={(e) => {
        setFocused(true);
        onFocus?.(e);
      }}
      onBlur={(e) => {
        setFocused(false);
        onBlur?.(e);
      }}
      style={(state) => {
        const base =
          typeof style === 'function'
            ? style({ pressed: state.pressed, focused })
            : style;
        return [base, focused && showFocusRing ? focusRingStyle : null];
      }}
    >
      {children}
    </Pressable>
  );
}
