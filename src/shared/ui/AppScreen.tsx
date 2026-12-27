import type { PropsWithChildren } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import type { LinearGradientProps } from 'expo-linear-gradient';
import { useGameStore } from '../state/gameStore';
import { colors as defaultColors, spacing, themes, type ThemeColors } from '../theme/tokens';

const defaultPageGradientLocations = [0, 0.25, 0.55, 1] as const;

type AppScreenProps = PropsWithChildren<{
  footer?: React.ReactNode;
  scroll?: boolean;
  colors?: ThemeColors;
  backgroundColor?: string;
  backgroundGradient?: LinearGradientProps['colors'];
  backgroundGradientLocations?: LinearGradientProps['locations'];
  contentGap?: number;
  contentPaddingHorizontal?: number;
}>;

export function AppScreen({
  children,
  footer,
  scroll = true,
  colors,
  backgroundColor,
  backgroundGradient,
  backgroundGradientLocations = defaultPageGradientLocations,
  contentGap = spacing.md,
  contentPaddingHorizontal = spacing.md,
}: AppScreenProps) {
  const themeId = useGameStore((state) => state.theme);
  const activeTheme = colors ?? themes[themeId];
  const resolvedGradient = backgroundGradient ?? activeTheme.pageGradient;
  const resolvedBackgroundColor =
    backgroundColor ?? resolvedGradient[resolvedGradient.length - 1] ?? activeTheme.background;
  const contentStyle = [styles.content, { gap: contentGap, paddingHorizontal: contentPaddingHorizontal }];

  return (
    <View style={[styles.safeArea, { backgroundColor: resolvedBackgroundColor }]}>
      <LinearGradient
        colors={resolvedGradient}
        locations={backgroundGradientLocations}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />
      <SafeAreaView style={styles.safeAreaTransparent} edges={['top', 'bottom']}>
        {scroll ? (
          <ScrollView contentContainerStyle={contentStyle} showsVerticalScrollIndicator={false}>
            {children}
          </ScrollView>
        ) : (
          <View style={contentStyle}>{children}</View>
        )}
        {footer}
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: defaultColors.background,
  },
  safeAreaTransparent: {
    flex: 1,
    backgroundColor: 'transparent',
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
