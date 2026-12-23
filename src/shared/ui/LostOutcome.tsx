import { Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { ArrowLeft, ArrowRight } from 'lucide-react-native';
import { getSessionProgressPercent, type GameSession } from '../../domain/sudoku/session';
import { spacing, type ThemeColors } from '../theme/tokens';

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
    <View
      style={[StyleSheet.absoluteFill, styles.backdrop, { backgroundColor: lostColors.backdrop }]}
      pointerEvents="auto"
    >
      <View
        style={[
          styles.card,
          {
            backgroundColor: lostColors.cardBg,
            borderColor: lostColors.cardBorder,
            shadowColor: colors.shadow,
          },
        ]}
      >
        <View style={styles.headerBlock}>
          <Text style={[styles.eyebrow, { color: lostColors.eyebrow }]}>MISTAKE LIMIT REACHED</Text>
          <Text style={[styles.title, { color: lostColors.title }]}>Game Over</Text>
        </View>

        <View style={[styles.progressBox, { backgroundColor: lostColors.progressBg }]}>
          <Text style={[styles.progressTitle, { color: lostColors.progressLabel }]}>Current Progress</Text>
          <View style={styles.progressRow}>
            <View
              accessible
              style={[styles.progressTrack, { backgroundColor: lostColors.progressTrack }]}
              accessibilityRole="progressbar"
              accessibilityValue={{ min: 0, max: 100, now: progressPercent }}
            >
              <View
                style={[
                  styles.progressFill,
                  {
                    width: `${progressPercent}%`,
                    backgroundColor: lostColors.progressFill,
                  },
                ]}
              />
            </View>
            <Text style={[styles.progressValue, styles.tabularText, { color: lostColors.title }]}>
              {progressPercent}%
            </Text>
          </View>
        </View>

        <Text style={[styles.message, { color: lostColors.body }]}>{lostColors.message}</Text>

        <View style={styles.actions}>
          <Pressable
            onPress={onRestart}
            accessibilityRole="button"
            accessibilityLabel="Restart"
            style={({ pressed }) => [styles.primaryPress, pressed && { opacity: 0.85 }]}
          >
            <LinearGradient
              colors={lostColors.restartGradient}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.primaryButton}
            >
              <Text style={[styles.primaryLabel, { color: lostColors.restartText }]}>RESTART</Text>
              <ArrowRight size={16} color={lostColors.restartText} strokeWidth={2.5} />
            </LinearGradient>
          </Pressable>

          <Pressable
            onPress={onNewGame}
            accessibilityRole="button"
            accessibilityLabel="New Game"
            style={({ pressed }) => [
              styles.secondaryButton,
              {
                backgroundColor: lostColors.secondaryBg,
                borderColor: lostColors.secondaryBorder,
              },
              pressed && { opacity: 0.8 },
            ]}
          >
            <Text style={[styles.secondaryLabel, { color: lostColors.secondaryText }]}>NEW GAME</Text>
            <ArrowRight size={16} color={lostColors.secondaryText} strokeWidth={2.5} />
          </Pressable>

          <Pressable
            onPress={onBackToHome}
            accessibilityRole="button"
            accessibilityLabel="Back to Home"
            style={({ pressed }) => [styles.backButton, pressed && { opacity: 0.7 }]}
          >
            <ArrowLeft size={15} color={lostColors.backText} strokeWidth={2.2} />
            <Text style={[styles.backLabel, { color: lostColors.backText }]}>Back to Home</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
  },
  card: {
    width: '100%',
    maxWidth: 344,
    borderRadius: 28,
    borderWidth: 1,
    paddingHorizontal: spacing.lg,
    paddingVertical: 28,
    alignItems: 'center',
    gap: spacing.md,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.16,
    shadowRadius: 20,
    elevation: 6,
  },
  headerBlock: {
    alignItems: 'center',
    gap: 6,
  },
  eyebrow: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '700',
    letterSpacing: 1,
    textAlign: 'center',
  },
  title: {
    fontSize: 30,
    lineHeight: 36,
    fontWeight: '800',
    textAlign: 'center',
  },
  progressBox: {
    width: '100%',
    borderRadius: 16,
    paddingHorizontal: spacing.md,
    paddingVertical: 14,
    gap: spacing.sm,
  },
  progressTitle: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
    textAlign: 'center',
  },
  progressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  progressTrack: {
    flex: 1,
    height: 10,
    borderRadius: 999,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 999,
  },
  progressValue: {
    fontSize: 14,
    lineHeight: 18,
    fontWeight: '700',
  },
  tabularText: {
    fontVariant: ['tabular-nums'],
  },
  message: {
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '500',
    textAlign: 'center',
    paddingHorizontal: spacing.xs,
  },
  actions: {
    width: '100%',
    gap: 12,
    marginTop: spacing.xs,
  },
  primaryPress: {
    borderRadius: 16,
    overflow: 'hidden',
  },
  primaryButton: {
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: 16,
  },
  primaryLabel: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  secondaryButton: {
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: 16,
    borderWidth: 1.5,
  },
  secondaryLabel: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  backButton: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  backLabel: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '600',
  },
});
