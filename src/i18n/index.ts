import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import AsyncStorage from '@react-native-async-storage/async-storage';
import en from './locales/en';
import ru from './locales/ru';
import tr from './locales/tr';

export const APP_LANGUAGE_STORAGE_KEY = '@nythera_language';
export const APP_LANGUAGES = ['en', 'tr', 'ru'] as const;
export type AppLanguage = (typeof APP_LANGUAGES)[number];

export function isAppLanguage(value: unknown): value is AppLanguage {
  return typeof value === 'string' && APP_LANGUAGES.some((language) => language === value);
}

const getJavaScriptLanguage = () => {
  const locale = Intl.DateTimeFormat().resolvedOptions().locale;
  return locale.split(/[-_]/)[0] || 'en';
};

const getDeviceLanguage = () => {
  try {
    const localization = require('expo-localization') as typeof import('expo-localization');
    return localization.getLocales()[0]?.languageCode || getJavaScriptLanguage();
  } catch (error) {
    if (!(error instanceof Error && error.message.includes("Cannot find native module 'ExpoLocalization'"))) {
      console.warn('Expo Localization is unavailable; falling back to the JavaScript locale.', error);
    }
    return getJavaScriptLanguage();
  }
};

export const languageInitialization = i18n
  .use(initReactI18next)
  .init({
    resources: {
      en: { translation: en },
      tr: { translation: tr },
      ru: { translation: ru },
    },
    lng: getDeviceLanguage(),
    fallbackLng: 'en',
    interpolation: {
      escapeValue: false,
    },
    react: {
      useSuspense: false,
    },
  })
  .then(async () => {
    try {
      const savedLanguage = await AsyncStorage.getItem(APP_LANGUAGE_STORAGE_KEY);
      if (isAppLanguage(savedLanguage)) {
        await i18n.changeLanguage(savedLanguage);
      }
    } catch (error) {
      console.warn('Failed to restore saved app language:', error);
    }
  });
void languageInitialization.catch((error) => {
  console.warn('Failed to initialize app translations:', error);
});

export async function changeAppLanguage(language: AppLanguage) {
  await languageInitialization;
  const previousLanguage = i18n.language;
  await i18n.changeLanguage(language);

  try {
    await AsyncStorage.setItem(APP_LANGUAGE_STORAGE_KEY, language);
  } catch (error) {
    try {
      await i18n.changeLanguage(previousLanguage || 'en');
    } catch (restoreError) {
      console.warn('Failed to restore the previous app language:', restoreError);
    }
    throw error;
  }
}

export default i18n;
