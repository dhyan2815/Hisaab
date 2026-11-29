export const API_URL = process.env.EXPO_PUBLIC_API_URL;
export const GOOGLE_WEB_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
/** Sign-in is required only when both are set; builds without them keep the anonymous device identity. */
export const signInEnabled = !!API_URL && !!GOOGLE_WEB_CLIENT_ID;
