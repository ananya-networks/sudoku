import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { ArrowLeft, ArrowRight } from 'lucide-react-native';
import { getSessionProgressPercent, type GameSession } from '../../domain/sudoku/session';
import { borderWidths, radii, shadows, sizes, spacing, typography, type ThemeColors } from '../theme/tokens';

export interface LostOutcomeModalProps {
  session: GameSession;
  colors: ThemeColors;
  onRestart: () => void;
  onNewGame: () => void;
  onBackToHome: () => void;
}

export function LostOutcomeModal({ session, colors, onRestart, onNewGame, onBackToHome }: LostOutcomeModalProps) {
  const lostColors = colors.lost;
  const progressPercent = getSessionProgressPercent(session.state);

  return (
    <Modal visible transparent animationType="none" statusBarTranslucent onRequestClose={onBackToHome}>
      <View
        style={[styles.backdrop, { backgroundColor: lostColors.backdrop }]}
        accessibilityViewIsModal
        pointerEvents="auto"
      >
        <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
          <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
            <View
              style={[
                styles.card,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  shadowColor: colors.shadow,
                },
              ]}
            >
              <View style={styles.headerBlock}>
                <Text style={[styles.eyebrow, { color: colors.highlightText }]}>MISTAKE LIMIT REACHED</Text>
                <Text style={[styles.title, { color: colors.textPrimary }]} accessibilityRole="header">
                  Game Over
                </Text>
              </View>

              <View style={[styles.progressBox, { backgroundColor: colors.background }]}>
                <Text style={[styles.progressTitle, { color: colors.textSecondary }]}>Current Progress</Text>
                <View style={styles.progressRow}>
                  <View
                    accessible
                    style={[styles.progressTrack, { backgroundColor: colors.border }]}
                    accessibilityRole="progressbar"
                    accessibilityLabel="Current Progress"
                    accessibilityValue={{ min: 0, max: 100, now: progressPercent }}
                  >
                    <View
                      style={[
                        styles.progressFill,
                        {
                          width: `${progressPercent}%`,
                          backgroundColor: colors.accent,
                        },
                      ]}
                    />
                  </View>
                  <Text style={[styles.progressValue, styles.tabularText, { color: colors.textPrimary }]}>
                    {progressPercent}%
                  </Text>
                </View>
              </View>

              <Text style={[styles.message, { color: colors.textSecondary }]}>{lostColors.message}</Text>

              <View style={styles.actions}>
                <Pressable
                  onPress={onRestart}
                  accessibilityRole="button"
                  accessibilityLabel="Restart"
                  style={({ pressed }) => [styles.primaryPress, pressed && { opacity: 0.85 }]}
                >
                  <LinearGradient
                    colors={colors.primaryGradient}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={styles.primaryButton}
                  >
                    <Text style={[styles.primaryLabel, { color: colors.onAccent }]}>RESTART</Text>
                    <ArrowRight size={16} color={colors.onAccent} strokeWidth={2.5} />
                  </LinearGradient>
                </Pressable>

                <Pressable
                  onPress={onNewGame}
                  accessibilityRole="button"
                  accessibilityLabel="New Game"
                  style={({ pressed }) => [
                    styles.secondaryButton,
                    {
                      backgroundColor: colors.peerCell,
                      borderColor: colors.accent,
                    },
                    pressed && { opacity: 0.8 },
                  ]}
                >
                  <Text style={[styles.secondaryLabel, { color: colors.highlightText }]}>NEW GAME</Text>
                  <ArrowRight size={16} color={colors.highlightText} strokeWidth={2.5} />
                </Pressable>

                <Pressable
                  onPress={onBackToHome}
                  accessibilityRole="button"
                  accessibilityLabel="Back to Home"
                  style={({ pressed }) => [styles.backButton, pressed && { opacity: 0.7 }]}
                >
                  <ArrowLeft size={15} color={colors.textSecondary} strokeWidth={2.2} />
                  <Text style={[styles.backLabel, { color: colors.textSecondary }]}>Back to Home</Text>
                </Pressable>
              </View>
            </View>
          </ScrollView>
        </SafeAreaView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
  },
  card: {
    width: '100%',
    maxWidth: 344,
    borderRadius: radii.modal,
    borderWidth: borderWidths.thin,
    padding: spacing.lg,
    alignItems: 'center',
    gap: spacing.md,
    ...shadows.modal,
  },
  headerBlock: {
    alignItems: 'center',
    gap: spacing.xs,
  },
  eyebrow: {
    ...typography.eyebrow,
    fontWeight: '700',
    letterSpacing: 1,
    textAlign: 'center',
  },
  title: {
    ...typography.pageTitle,
    fontWeight: '800',
    textAlign: 'center',
  },
  progressBox: {
    width: '100%',
    borderRadius: radii.button,
    padding: spacing.md,
    gap: spacing.sm,
  },
  progressTitle: {
    ...typography.caption,
    fontWeight: '600',
    textAlign: 'center',
  },
  progressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm + spacing.xs,
  },
  progressTrack: {
    flex: 1,
    height: 10,
    borderRadius: radii.pill,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: radii.pill,
  },
  progressValue: {
    ...typography.caption,
    fontWeight: '700',
  },
  tabularText: {
    fontVariant: ['tabular-nums'],
  },
  message: {
    ...typography.controlLabel,
    lineHeight: 22,
    fontWeight: '500',
    textAlign: 'center',
    paddingHorizontal: spacing.xs,
  },
  actions: {
    width: '100%',
    gap: spacing.sm + spacing.xs,
    marginTop: spacing.xs,
  },
  primaryPress: {
    borderRadius: radii.button,
    overflow: 'hidden',
  },
  primaryButton: {
    minHeight: sizes.button,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radii.button,
  },
  primaryLabel: {
    ...typography.button,
    letterSpacing: 0.5,
  },
  secondaryButton: {
    minHeight: sizes.button,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radii.button,
    borderWidth: borderWidths.medium,
  },
  secondaryLabel: {
    ...typography.button,
    letterSpacing: 0.5,
  },
  backButton: {
    minHeight: sizes.touchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
  },
  backLabel: {
    ...typography.controlLabel,
  },
});
