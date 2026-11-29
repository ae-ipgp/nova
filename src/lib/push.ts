/**
 * Device notifications (Web Push through Firebase Cloud Messaging). Loaded on demand: nothing from Firebase is
 * downloaded until someone presses "Hidupkan notifikasi". The browser only ever holds a device token; the
 * server key lives in Apps Script (FCM_SERVICE_ACCOUNT).
 */
export interface FirebaseWebConfig {
  apiKey: string
  projectId: string
  messagingSenderId: string
  appId: string
  authDomain?: string
}

export type PushState = 'unsupported' | 'unconfigured' | 'denied' | 'off' | 'on'

const TOKEN_KEY = 'nova.push.token'

export function parseFirebaseConfig(raw: string | undefined): FirebaseWebConfig | null {
  if (!raw?.trim()) return null
  try {
    const c = JSON.parse(raw) as Partial<FirebaseWebConfig>
    return c.apiKey && c.projectId && c.messagingSenderId && c.appId ? (c as FirebaseWebConfig) : null
  } catch {
    return null
  }
}

export const deviceToken = (): string | null => {
  try {
    return localStorage.getItem(TOKEN_KEY)
  } catch {
    return null
  }
}

/** Can this browser receive push at all? (iPhone/iPad need NoVA added to the Home Screen first.) */
export async function browserSupportsPush(): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window) || !('serviceWorker' in navigator) || !('PushManager' in window)) return false
  try {
    const { isSupported } = await import('firebase/messaging')
    return await isSupported()
  } catch {
    return false
  }
}

async function messagingFor(config: FirebaseWebConfig) {
  const { getApp, getApps, initializeApp } = await import('firebase/app')
  const { getMessaging } = await import('firebase/messaging')
  const app = getApps().some((a) => a.name === 'nova') ? getApp('nova') : initializeApp(config, 'nova')
  return getMessaging(app)
}

/** Asks permission, registers this device with Firebase and returns its token. */
export async function enableDevicePush(config: FirebaseWebConfig, vapidKey: string): Promise<string> {
  const permission = await Notification.requestPermission()
  if (permission !== 'granted') throw new Error('denied')
  const registration = await Promise.race([navigator.serviceWorker.ready, new Promise<never>((_, rej) => setTimeout(() => rej(new Error('worker')), 8000))])
  const { getToken } = await import('firebase/messaging')
  const token = await getToken(await messagingFor(config), { vapidKey, serviceWorkerRegistration: registration })
  if (!token) throw new Error('token')
  try {
    localStorage.setItem(TOKEN_KEY, token)
  } catch {
    /* the token still works; it just cannot be remembered for switching off */
  }
  return token
}

export async function disableDevicePush(config: FirebaseWebConfig | null): Promise<string | null> {
  const token = deviceToken()
  try {
    if (config) {
      const { deleteToken } = await import('firebase/messaging')
      await deleteToken(await messagingFor(config))
    }
  } catch {
    /* the server forgets the token either way */
  }
  try {
    localStorage.removeItem(TOKEN_KEY)
  } catch {
    /* ignore */
  }
  return token
}
