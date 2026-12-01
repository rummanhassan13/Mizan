import { useFonts } from 'expo-font';
import { Amiri_400Regular } from '@expo-google-fonts/amiri/400Regular';
import { Amiri_700Bold } from '@expo-google-fonts/amiri/700Bold';
import { Fraunces_400Regular } from '@expo-google-fonts/fraunces/400Regular';
import { Fraunces_600SemiBold } from '@expo-google-fonts/fraunces/600SemiBold';
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { NotoNastaliqUrdu_400Regular } from '@expo-google-fonts/noto-nastaliq-urdu/400Regular';
import { NotoNastaliqUrdu_600SemiBold } from '@expo-google-fonts/noto-nastaliq-urdu/600SemiBold';
import { FONT } from './fonts';

/**
 * Every face the app uses, keyed by the family names in `FONT`.
 * Imported per weight (deep paths) so unused weights are not bundled.
 */
export const FONT_SOURCES: Record<(typeof FONT)[keyof typeof FONT], number> = {
  [FONT.serif]: Fraunces_400Regular,
  [FONT.serifSemiBold]: Fraunces_600SemiBold,
  [FONT.sans]: Inter_400Regular,
  [FONT.sansMedium]: Inter_500Medium,
  [FONT.sansSemiBold]: Inter_600SemiBold,
  [FONT.arabic]: Amiri_400Regular,
  [FONT.arabicBold]: Amiri_700Bold,
  [FONT.urdu]: NotoNastaliqUrdu_400Regular,
  [FONT.urduSemiBold]: NotoNastaliqUrdu_600SemiBold,
};

/**
 * Loads Fraunces, Inter, Amiri and Noto Nastaliq Urdu. Call once in the root
 * layout and keep the splash screen up until `loaded` (or `error`) is set.
 * On error the app still works: text falls back to the system font.
 */
export function useAppFonts(): { loaded: boolean; error: Error | null } {
  const [loaded, error] = useFonts(FONT_SOURCES);
  return { loaded, error };
}
