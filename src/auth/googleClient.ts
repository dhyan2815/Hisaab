import { GoogleSignin, isSuccessResponse } from '@react-native-google-signin/google-signin';
import { GOOGLE_WEB_CLIENT_ID } from './config';

/** Google's account picker → an ID token for our server (aud = web client ID). null when cancelled. */
export async function googleIdToken(): Promise<{ idToken: string; name: string; email: string } | null> {
  GoogleSignin.configure({ webClientId: GOOGLE_WEB_CLIENT_ID });
  await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
  const res = await GoogleSignin.signIn();
  if (!isSuccessResponse(res)) return null;
  const { idToken, user } = res.data;
  if (!idToken) throw new Error('Google returned no ID token (check EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID)');
  return { idToken, name: user.name ?? '', email: user.email };
}

/** Forget the Google account choice so the next sign-in shows the picker again. Never throws. */
export const googleSignOut = () => GoogleSignin.signOut().catch(() => {});
