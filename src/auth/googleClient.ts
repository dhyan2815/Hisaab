import { GOOGLE_WEB_CLIENT_ID } from './config';

// Loaded on first use, not at import: the library grabs its native module eagerly and throws when the
// installed build predates it. A static import would crash every screen that imports this file.
const lib = (): typeof import('@react-native-google-signin/google-signin') => require('@react-native-google-signin/google-signin');

/** Google's account picker → an ID token for our server (aud = web client ID). null when cancelled. */
export async function googleIdToken(): Promise<{ idToken: string; name: string; email: string } | null> {
  const { GoogleSignin, isSuccessResponse } = lib();
  GoogleSignin.configure({ webClientId: GOOGLE_WEB_CLIENT_ID });
  await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
  const res = await GoogleSignin.signIn();
  if (!isSuccessResponse(res)) return null;
  const { idToken, user } = res.data;
  if (!idToken) throw new Error('Google returned no ID token (check EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID)');
  return { idToken, name: user.name ?? '', email: user.email };
}

/** Forget the Google account choice so the next sign-in shows the picker again. Never throws. */
export async function googleSignOut(): Promise<void> {
  try {
    await lib().GoogleSignin.signOut();
  } catch {
    // not signed in, or a build without the native module: nothing to forget
  }
}
