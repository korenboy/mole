import React, { Component, type ErrorInfo, type ReactNode } from 'react';
import { I18nManager, Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import type { ScreenName } from './ids';
import { captureError } from './sentry';
import { track } from './track';

function Fallback({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation();
  // Read directly from I18nManager: this boundary must work even if the i18n layer failed.
  const dir = { writingDirection: I18nManager.isRTL ? ('rtl' as const) : ('ltr' as const) };
  const goHome = () => {
    try {
      router.replace('/home');
    } catch {
      // ignore
    }
    onRetry();
  };
  return (
    <View style={styles.container} accessibilityRole="alert">
      <Text style={[styles.title, dir]} accessibilityRole="header">
        {t('errors.title', { defaultValue: 'Something went wrong' })}
      </Text>
      <Text style={[styles.message, dir]}>
        {t('errors.message', { defaultValue: 'An unexpected error occurred. You can try again.' })}
      </Text>
      <Pressable
        style={[styles.button, styles.primary]}
        onPress={onRetry}
        accessibilityRole="button"
        accessibilityLabel={t('errors.retry', { defaultValue: 'Try again' })}
      >
        <Text style={[styles.buttonText, dir]}>
          {t('errors.retry', { defaultValue: 'Try again' })}
        </Text>
      </Pressable>
      <Pressable
        style={[styles.button, styles.secondary]}
        onPress={goHome}
        accessibilityRole="button"
        accessibilityLabel={t('errors.home', { defaultValue: 'Back to home' })}
      >
        <Text style={[styles.buttonText, dir]}>
          {t('errors.home', { defaultValue: 'Back to home' })}
        </Text>
      </Pressable>
    </View>
  );
}

interface Props {
  screen: ScreenName;
  children: ReactNode;
}
interface State {
  hasError: boolean;
}

class Boundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, _info: ErrorInfo): void {
    captureError(error, { screen: this.props.screen, code: 'render_error' });
    track('error_shown', { screen: this.props.screen, code: 'render_error' });
  }

  private reset = () => this.setState({ hasError: false });

  render() {
    return this.state.hasError ? <Fallback onRetry={this.reset} /> : this.props.children;
  }
}

/** Root-level boundary. */
export function AppErrorBoundary({ children }: { children: ReactNode }) {
  return <Boundary screen="unknown">{children}</Boundary>;
}

/** Per-screen boundary. */
export function ScreenBoundary({ screen, children }: Props) {
  return <Boundary screen={screen}>{children}</Boundary>;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0B0B0D',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 16,
  },
  title: { color: '#EDE6D6', fontSize: 24, fontWeight: '700', textAlign: 'center' },
  message: { color: '#EDE6D6', fontSize: 16, opacity: 0.8, textAlign: 'center' },
  button: { minWidth: 200, paddingVertical: 14, borderRadius: 12, alignItems: 'center' },
  primary: { backgroundColor: '#C8102E' },
  secondary: { borderWidth: 1, borderColor: '#C8102E' },
  buttonText: { color: '#EDE6D6', fontSize: 16, fontWeight: '600' },
});
