import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
// One file per weight: the packages' index would put every weight and italic (6 MB) into the app.
import { InterTight_400Regular } from '@expo-google-fonts/inter-tight/400Regular';
import { InterTight_500Medium } from '@expo-google-fonts/inter-tight/500Medium';
import { InterTight_600SemiBold } from '@expo-google-fonts/inter-tight/600SemiBold';
import { InterTight_700Bold } from '@expo-google-fonts/inter-tight/700Bold';
import { MuktaVaani_400Regular } from '@expo-google-fonts/mukta-vaani/400Regular';
import { MuktaVaani_500Medium } from '@expo-google-fonts/mukta-vaani/500Medium';
import { MuktaVaani_600SemiBold } from '@expo-google-fonts/mukta-vaani/600SemiBold';
import { MuktaVaani_700Bold } from '@expo-google-fonts/mukta-vaani/700Bold';

/** Fonts loaded at launch. Android has its own list: fonts.android.ts. */
export const LAUNCH_FONTS = {
  ...MaterialCommunityIcons.font,
  InterTight_400Regular, InterTight_500Medium, InterTight_600SemiBold, InterTight_700Bold,
  MuktaVaani_400Regular, MuktaVaani_500Medium, MuktaVaani_600SemiBold, MuktaVaani_700Bold,
};
