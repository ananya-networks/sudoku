import type { PropsWithChildren } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, spacing } from '../theme/tokens';
import type { LinearGradientProps } from 'expo-linear-gradient';

type AppScreenProps = PropsWithChildren<{
  footer?: React.ReactNode;
  scroll?: boolean;
  backgroundColor?: string;
  backgroundGradient?: LinearGradientProps['colors'];
  contentGap?: number;
}>;

export function AppScreen({
  children,
  footer,
  scroll = true,
  backgroundColor = colors.background,
  backgroundGradient,
  contentGap = spacing.md,
}: AppScreenProps) {
  const contentStyle = [styles.content, { gap: contentGap }];

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor }]} edges={['top', 'bottom']}>
      {backgroundGradient && (
        <LinearGradient
          colors={backgroundGradient}
          start={{ x: 0, y: 0 }}
          end={{ x: 0, y: 1 }}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />
      )}
      {scroll ? (
        <ScrollView contentContainerStyle={contentStyle} showsVerticalScrollIndicator={false}>
          {children}
        </ScrollView>
      ) : (
        <View style={contentStyle}>{children}</View>
      )}
      {footer}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    flexGrow: 1,
    width: '100%',
    maxWidth: 920,
    alignSelf: 'center',
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
    gap: spacing.md,
  },
});
