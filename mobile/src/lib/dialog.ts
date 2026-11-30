// Cross-platform alert/confirm. React Native's Alert.alert does nothing on the web
// (react-native-web ships it as a no-op), so the website uses the browser's own dialogs.
import { Alert, Platform, type AlertButton } from 'react-native';

export function showAlert(title: string, message?: string, buttons?: AlertButton[]): void {
  if (Platform.OS !== 'web') {
    Alert.alert(title, message, buttons);
    return;
  }
  const text = message ? `${title}\n\n${message}` : title;
  const action = buttons?.find((b) => b.style !== 'cancel' && b.onPress);
  if (!action) {
    window.alert(text);
    buttons?.[0]?.onPress?.();
    return;
  }
  if (window.confirm(text)) action.onPress?.();
  else buttons?.find((b) => b.style === 'cancel')?.onPress?.();
}
