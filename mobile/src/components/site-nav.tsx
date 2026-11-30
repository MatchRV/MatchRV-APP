// Website header (wide browser windows only). Replaces the phone tab bar with a
// top navigation bar, using the app's own logo, colors and fonts.
import { Image } from 'expo-image';
import { router, usePathname, type Href } from 'expo-router';
import { Pressable, StyleSheet, Text, View, type PressableStateCallbackType } from 'react-native';

import { SITE_MAX_WIDTH } from '@/lib/layout';
import { useAuth } from '@/state/auth';
import { Colors, Radius, Spacing, Type } from '@/theme';

type WebPressState = PressableStateCallbackType & { hovered?: boolean };

const LINKS: { href: Href; label: string; match: (p: string) => boolean }[] = [
  { href: '/', label: 'Discover', match: (p) => p === '/' || p.startsWith('/rv/') || p.startsWith('/tow-fit/') },
  { href: '/ask', label: 'Ask AI', match: (p) => p.startsWith('/ask') },
  { href: '/saved', label: 'Saved', match: (p) => p.startsWith('/saved') || p.startsWith('/compare') },
  { href: '/inquiries', label: 'Inquiries', match: (p) => p.startsWith('/inquiries') || p.startsWith('/inquiry/') },
];

export function SiteNav() {
  const pathname = usePathname();
  const { user } = useAuth();
  const accountActive = pathname.startsWith('/account');

  return (
    <View style={styles.bar} accessibilityRole="header">
      <View style={styles.inner}>
        <Pressable onPress={() => router.navigate('/')} accessibilityRole="link" accessibilityLabel="MatchRV home">
          <Image source={require('../../assets/images/logo-transparent.png')} style={styles.logo} contentFit="contain" />
        </Pressable>
        <View style={styles.links} accessibilityRole="menubar">
          {LINKS.map((l) => {
            const active = l.match(pathname);
            return (
              <Pressable
                key={l.label}
                onPress={() => router.navigate(l.href)}
                accessibilityRole="link"
                accessibilityState={{ selected: active }}
                style={(s) => [styles.link, (s as WebPressState).hovered && !active ? styles.linkHover : null]}>
                <Text style={[Type.labelLarge, { color: active ? Colors.accent : Colors.text }]}>{l.label}</Text>
                <View style={[styles.underline, active ? styles.underlineActive : null]} />
              </Pressable>
            );
          })}
        </View>
        <View style={{ flex: 1 }} />
        <Pressable
          onPress={() => router.navigate('/account')}
          accessibilityRole="link"
          style={(s) => [
            styles.account,
            accountActive || user ? styles.accountOutline : styles.accountFilled,
            (s as WebPressState).hovered ? { opacity: 0.85 } : null,
          ]}>
          <Text style={[Type.labelLarge, { color: accountActive || user ? Colors.accent : Colors.onAccent }]}>{user ? 'Account' : 'Sign in'}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { backgroundColor: Colors.surface, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: Colors.divider },
  inner: {
    width: '100%',
    maxWidth: SITE_MAX_WIDTH,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    height: 68,
    gap: Spacing.xl,
  },
  logo: { width: 150, height: 44 },
  links: { flexDirection: 'row', alignItems: 'stretch', gap: Spacing.xs, height: '100%' },
  link: { paddingHorizontal: Spacing.md, justifyContent: 'center', borderRadius: Radius.sm },
  linkHover: { backgroundColor: Colors.surfaceRaised },
  underline: { position: 'absolute', left: Spacing.md, right: Spacing.md, bottom: 0, height: 3, borderRadius: 2 },
  underlineActive: { backgroundColor: Colors.accent },
  account: { paddingHorizontal: Spacing.lg, paddingVertical: 10, borderRadius: Radius.md, borderWidth: 1 },
  accountFilled: { backgroundColor: Colors.accent, borderColor: Colors.accent },
  accountOutline: { borderColor: Colors.accent },
});
