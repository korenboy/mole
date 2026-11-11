import {
  Heebo_400Regular,
  Heebo_500Medium,
  Heebo_700Bold,
  Heebo_800ExtraBold,
} from '@expo-google-fonts/heebo';
import { RubikDirt_400Regular } from '@expo-google-fonts/rubik-dirt';
import { SecularOne_400Regular } from '@expo-google-fonts/secular-one';
import { useFonts } from 'expo-font';

export const fontFamily = {
  regular: 'Heebo_400Regular',
  medium: 'Heebo_500Medium',
  bold: 'Heebo_700Bold',
  extraBold: 'Heebo_800ExtraBold',
  heading: 'SecularOne_400Regular',
  stamp: 'RubikDirt_400Regular',
} as const;

/** Loads all app fonts. Returns [loaded, error]. */
export function useAppFonts(): [boolean, Error | null] {
  return useFonts({
    Heebo_400Regular,
    Heebo_500Medium,
    Heebo_700Bold,
    Heebo_800ExtraBold,
    SecularOne_400Regular,
    RubikDirt_400Regular,
  });
}
