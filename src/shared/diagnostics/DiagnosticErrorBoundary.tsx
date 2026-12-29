import { Component, type ErrorInfo, type PropsWithChildren } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { radii, sizes, spacing, type ThemeColors, typography } from '../theme/tokens';
import { captureDiagnosticError } from './sentry';

interface DiagnosticErrorBoundaryProps extends PropsWithChildren {
  readonly colors: ThemeColors;
}

interface DiagnosticErrorBoundaryState {
  readonly hasError: boolean;
}

export class DiagnosticErrorBoundary extends Component<DiagnosticErrorBoundaryProps, DiagnosticErrorBoundaryState> {
  state: DiagnosticErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): DiagnosticErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, _errorInfo: ErrorInfo): void {
    captureDiagnosticError(error, { area: 'render' });
  }

  private handleReset = () => {
    this.setState({ hasError: false });
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const { colors } = this.props;
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <Text style={[styles.title, { color: colors.textPrimary }]}>Something went wrong</Text>
        <Text style={[styles.body, { color: colors.textSecondary }]}>
          Your saved puzzle on this device is safe. Try reloading the screen.
        </Text>
        <Pressable
          onPress={this.handleReset}
          accessibilityRole="button"
          accessibilityLabel="Try again"
          style={({ pressed }) => [styles.button, { backgroundColor: colors.accent }, pressed && { opacity: 0.85 }]}
        >
          <Text style={[styles.buttonLabel, { color: colors.onAccent }]}>Try again</Text>
        </Pressable>
      </View>
    );
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
    gap: spacing.md,
  },
  title: {
    ...typography.pageTitle,
    textAlign: 'center',
  },
  body: {
    ...typography.body,
    textAlign: 'center',
  },
  button: {
    minHeight: sizes.touchTarget,
    minWidth: 160,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    borderRadius: radii.control,
  },
  buttonLabel: {
    ...typography.controlLabel,
  },
});
