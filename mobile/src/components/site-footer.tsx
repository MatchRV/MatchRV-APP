import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import { SITE_MAX_WIDTH, useIsWide } from '@/lib/layout';
import { Colors, Spacing, Type } from '@/theme';

const CONTACT_EMAIL = 'jonathan@matchrv.com';
const DEALER_PORTAL_URL = 'https://dealer.matchrv.com';

export function SiteFooter() {
  const wide = useIsWide();

  return (
    <View style={styles.footer} accessibilityRole="summary" accessibilityLabel="MatchRV site footer">
      <View style={[styles.inner, wide && styles.innerWide]}>
        <View style={styles.brandCol}>
          <Pressable onPress={() => router.navigate('/')} accessibilityRole="link" accessibilityLabel="MatchRV home">
            <Image
              source={require('../../assets/images/logo-transparent.png')}
              style={styles.logo}
              contentFit="contain"
              accessibilityLabel="MatchRV"
            />
          </Pressable>
          <Text style={[Type.bodySmall, { color: Colors.textMuted, maxWidth: 280 }]}>
            Live dealer RV inventory with verified specs, Market Pulse pricing, and direct dealer inquiries.
          </Text>
        </View>

        <View style={styles.linksRow}>
          <View style={styles.col}>
            <Text style={[Type.labelMedium, { color: Colors.accent }]} accessibilityRole="header">
              Browse
            </Text>
            <FooterLink label="Discover RVs" onPress={() => router.navigate('/')} />
            <FooterLink label="RV Gallery" onPress={() => router.navigate('/gallery')} />
            <FooterLink label="Market Pulse" onPress={() => router.navigate('/pulse')} />
            <FooterLink label="Ask AI" onPress={() => router.navigate('/ask')} />
          </View>

          <View style={styles.col}>
            <Text style={[Type.labelMedium, { color: Colors.accent }]} accessibilityRole="header">
              Shopping
            </Text>
            <FooterLink label="Saved RVs" onPress={() => router.navigate('/saved')} />
            <FooterLink label="Inquiries" onPress={() => router.navigate('/inquiries')} />
            <FooterLink label="Compare RVs" onPress={() => router.push('/compare')} />
          </View>

          <View style={styles.col}>
            <Text style={[Type.labelMedium, { color: Colors.accent }]} accessibilityRole="header">
              Contact & Dealers
            </Text>
            <FooterLink
              label="Email MatchRV"
              onPress={() => void Linking.openURL(`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent('MatchRV Inquiry')}`)}
            />
            <FooterLink
              label="Dealer Portal"
              onPress={() => void Linking.openURL(DEALER_PORTAL_URL)}
            />
          </View>
        </View>
      </View>

      <View style={styles.bottomBar}>
        <Text style={[Type.labelSmall, { color: Colors.textMuted }]}>
          © {new Date().getFullYear()} MatchRV · Live dealer listings
        </Text>
      </View>
    </View>
  );
}

function FooterLink({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="link" accessibilityLabel={label} style={styles.linkBtn}>
      <Text style={[Type.bodySmall, { color: Colors.text }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  footer: {
    marginTop: Spacing.xxl,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.divider,
    backgroundColor: Colors.surface,
    paddingTop: Spacing.xl,
    paddingBottom: Spacing.lg,
    paddingHorizontal: Spacing.lg,
  },
  inner: {
    width: '100%',
    maxWidth: SITE_MAX_WIDTH,
    alignSelf: 'center',
    gap: Spacing.xl,
  },
  innerWide: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  brandCol: { gap: Spacing.sm },
  logo: { width: 132, height: 40 },
  linksRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xl,
  },
  col: { gap: 6, minWidth: 120 },
  linkBtn: { paddingVertical: 2 },
  bottomBar: {
    width: '100%',
    maxWidth: SITE_MAX_WIDTH,
    alignSelf: 'center',
    marginTop: Spacing.xl,
    paddingTop: Spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.divider,
  },
});
