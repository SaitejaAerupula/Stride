import type { PushPermissionState } from '../types/fitness';

export function isBrowserNotificationSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function getBrowserNotificationPermission(): PushPermissionState {
  if (!isBrowserNotificationSupported()) {
    return 'denied';
  }
  const perm = Notification.permission;
  if (perm === 'granted' || perm === 'denied' || perm === 'default') {
    return perm;
  }
  return 'default';
}

export async function requestBrowserNotificationPermission(): Promise<PushPermissionState> {
  if (!isBrowserNotificationSupported()) {
    return 'denied';
  }
  try {
    const result = await Notification.requestPermission();
    if (result === 'granted' || result === 'denied' || result === 'default') {
      return result;
    }
    return 'default';
  } catch {
    return getBrowserNotificationPermission();
  }
}

export function dispatchLocalPushNotification(title: string, body: string): boolean {
  if (!isBrowserNotificationSupported() || Notification.permission !== 'granted') {
    return false;
  }
  try {
    new Notification(title, {
      body,
      tag: `stridepulse-${Date.now()}`,
      silent: false,
    });
    return true;
  } catch {
    return false;
  }
}
