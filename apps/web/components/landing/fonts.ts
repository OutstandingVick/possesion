/** Possession brand type: Special Gothic Expanded One (headlines), Special Gothic (text), Rubik Iso (logo). */
import { Rubik_Iso, Special_Gothic, Special_Gothic_Expanded_One } from 'next/font/google';

export const brandDisplay = Special_Gothic_Expanded_One({
  subsets: ['latin'],
  weight: '400',
  variable: '--font-brand-display',
  display: 'swap',
});

export const brandText = Special_Gothic({
  subsets: ['latin'],
  weight: ['400', '500', '700'],
  variable: '--font-brand-text',
  display: 'swap',
});

export const brandLogo = Rubik_Iso({
  subsets: ['latin'],
  weight: '400',
  variable: '--font-brand-logo',
  display: 'swap',
});

export const brandFontVars = `${brandDisplay.variable} ${brandText.variable} ${brandLogo.variable}`;
