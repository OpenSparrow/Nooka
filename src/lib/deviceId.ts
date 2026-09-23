import { getStorageItem, setStorageItem } from './storage';
import { generateId } from './utils';

const DEVICE_ID_KEY = 'nooka_device_id';

let cachedDeviceId: string | null = null;

export async function getDeviceId(): Promise<string> {
  if (cachedDeviceId) return cachedDeviceId;

  const stored = await getStorageItem<string>(DEVICE_ID_KEY);
  if (stored) {
    cachedDeviceId = stored;
    return stored;
  }

  const newId = `dev_${generateId()}`;
  await setStorageItem(DEVICE_ID_KEY, newId);
  cachedDeviceId = newId;
  return newId;
}
