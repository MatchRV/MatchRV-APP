import * as Google from 'expo-auth-session/providers/google';
import * as WebBrowser from 'expo-web-browser';
import * as FirebaseAuth from 'firebase/auth';
import { GoogleAuthProvider, signInWithCredential } from 'firebase/auth';
import { useState } from 'react';
import { Platform } from 'react-native';

import { config } from '@/lib/config';
import { getDesktopBridge } from '@/lib/desktop';
import { getFirebaseAuth } from '@/lib/firebase/app';
import { errorMessage } from '@/lib/format';
import { useToast } from '@/state/toast';

import { Button } from './ui';

WebBrowser.maybeCompleteAuthSession();

export function googleClientIdForPlatform(): string | undefined {
  const g = config.google;
  return Platform.select({ ios: g.iosClientId, android: g.androidClientId, default: g.webClientId });
}

export function canSignInWithGoogle(): boolean {
  if (getDesktopBridge()) return Boolean(config.google.webClientId);
  if (Platform.OS === 'web') return Boolean(getFirebaseAuth());
  return Boolean(googleClientIdForPlatform());
}

function DesktopGoogleSignInButton() {
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  const signIn = async () => {
    const desktop = getDesktopBridge();
    const auth = getFirebaseAuth();
    const clientId = config.google.webClientId;
    if (!desktop || !auth || !clientId) {
      toast('Google Sign-In is not configured.');
      return;
    }
    setBusy(true);
    try {
      const { idToken } = await desktop.googleSignIn(clientId);
      await signInWithCredential(auth, GoogleAuthProvider.credential(idToken));
      toast('Signed in');
    } catch (e) {
      toast(errorMessage(e, 'Google sign-in failed'));
    } finally {
      setBusy(false);
    }
  };

  return <Button title="Sign in with Google" loading={busy} onPress={() => void signIn()} testID="google-sign-in" />;
}

function WebPopupGoogleSignInButton() {
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  const signIn = async () => {
    const auth = getFirebaseAuth();
    const signInWithPopup = (
      FirebaseAuth as unknown as {
        signInWithPopup?: (a: FirebaseAuth.Auth, p: GoogleAuthProvider) => Promise<unknown>;
      }
    ).signInWithPopup;

    if (!auth || !signInWithPopup) {
      toast('Web Google sign-in is unavailable.');
      return;
    }
    setBusy(true);
    try {
      await signInWithPopup(auth, new GoogleAuthProvider());
      toast('Signed in');
    } catch (e) {
      toast(errorMessage(e, 'Google sign-in failed'));
    } finally {
      setBusy(false);
    }
  };

  return <Button title="Sign in with Google" loading={busy} onPress={() => void signIn()} testID="google-sign-in" />;
}

function ExpoGoogleSignInButton() {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [request, , promptAsync] = Google.useIdTokenAuthRequest({
    webClientId: config.google.webClientId,
    iosClientId: config.google.iosClientId,
    androidClientId: config.google.androidClientId,
  });

  const signIn = async () => {
    setBusy(true);
    try {
      const response = await promptAsync();
      if (response.type !== 'success') {
        if (response.type === 'error') toast(response.error?.message ?? 'Google sign-in failed');
        return;
      }
      const idToken = response.params.id_token ?? response.authentication?.idToken;
      const auth = getFirebaseAuth();
      if (!idToken || !auth) {
        toast('Google did not return an ID token.');
        return;
      }
      await signInWithCredential(auth, GoogleAuthProvider.credential(idToken));
      toast('Signed in');
    } catch (e) {
      toast(errorMessage(e, 'Firebase sign-in failed'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Button
      title="Sign in with Google"
      loading={busy}
      disabled={!request}
      onPress={() => void signIn()}
      testID="google-sign-in"
    />
  );
}

export function GoogleSignInButton() {
  if (getDesktopBridge()) return <DesktopGoogleSignInButton />;
  if (Platform.OS === 'web') return <WebPopupGoogleSignInButton />;
  return <ExpoGoogleSignInButton />;
}
