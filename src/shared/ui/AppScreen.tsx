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
  backgroundGradientLocations?: LinearGradientProps['locations'];
  contentGap?: number;
}>;

export function AppScreen({
  children,
  footer,
  scroll = true,
  backgroundColor = colors.background,
  backgroundGradient,
  backgroundGradientLocations,
  contentGap = spacing.md,
}: AppScreenProps) {
  const contentStyle = [styles.content, { gap: contentGap }];

  return (
    <View style={[styles.safeArea, { backgroundColor }]}>
      {backgroundGradient && (
        <LinearGradient
          colors={backgroundGradient}
          locations={backgroundGradientLocations}
          start={{ x: 0, y: 0 }}
          end={{ x: 0, y: 1 }}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />
      )}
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
    backgroundColor: colors.background,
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
