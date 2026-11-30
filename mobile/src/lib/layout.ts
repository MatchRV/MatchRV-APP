// Responsive layout for the website. Native apps (phones and tablets) always get the
// phone layout, so nothing here changes the mobile app. In a browser, the phone
// layout is used below WIDE_MIN_WIDTH and a full website layout above it.
import { Platform, useWindowDimensions, type ViewStyle } from 'react-native';

import { Spacing } from '@/theme';

export const WIDE_MIN_WIDTH = 900;
/** Max width of page content on a wide screen (the site nav spans the full width). */
export const SITE_MAX_WIDTH = 1240;

export function useIsWide(): boolean {
  const { width } = useWindowDimensions();
  return Platform.OS === 'web' && width >= WIDE_MIN_WIDTH;
}

/** Centered column for page content on a wide screen; undefined on phones and in the app. */
export function usePageWidth(maxWidth: number = SITE_MAX_WIDTH): ViewStyle | undefined {
  const wide = useIsWide();
  return wide ? { width: '100%', maxWidth, alignSelf: 'center' } : undefined;
}

/** Inner width available to page content (window width capped at the site width, minus padding). */
export function useContentWidth(maxWidth: number = SITE_MAX_WIDTH): number {
  const { width } = useWindowDimensions();
  const wide = useIsWide();
  return (wide ? Math.min(width, maxWidth) : width) - Spacing.lg * 2;
}
