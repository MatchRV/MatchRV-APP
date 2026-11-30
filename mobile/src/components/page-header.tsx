// Website (wide browser window) only: a back link and page title at the top of pages that
// open on top of the tabs. On phones and in the app, the screen's own header shows instead.
import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

import { useIsWide } from '@/lib/layout';
import { Colors, Spacing, Type } from '@/theme';

export function WidePageHeader({ title }: { title: string }) {
  const wide = useIsWide();
  if (!wide) return null;
  return (
    <View style={{ marginBottom: Spacing.lg, gap: Spacing.xs }}>
      <Pressable
        onPress={() => (router.canGoBack() ? router.back() : router.navigate('/'))}
        accessibilityRole="link"
        style={{ alignSelf: 'flex-start' }}>
        <Text style={[Type.labelLarge, { color: Colors.accent }]}>← Back</Text>
      </Pressable>
      <Text style={[Type.displayMedium, { color: Colors.text }]}>{title}</Text>
    </View>
  );
}
