import { cookies, headers } from 'next/headers'
import {
  DEFAULT_LOCALE,
  LOCALE_COOKIE,
  detectLocaleFromHeader,
  getMessages,
  isLocale,
  type Locale,
  type Messages,
} from '@/lib/i18n'

export async function getServerLocale(): Promise<Locale> {
  const cookieStore = await cookies()
  const cookieVal = cookieStore.get(LOCALE_COOKIE)?.value
  if (isLocale(cookieVal)) return cookieVal

  const headerStore = await headers()
  const acceptLang = headerStore.get('accept-language')
  return detectLocaleFromHeader(acceptLang) ?? DEFAULT_LOCALE
}

export async function getServerI18n(): Promise<{ locale: Locale; messages: Messages }> {
  const locale = await getServerLocale()
  return { locale, messages: getMessages(locale) }
}
