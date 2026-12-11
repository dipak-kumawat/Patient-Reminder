import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Stores a JSON-serializable value in AsyncStorage under `key`.
 */
export async function setStorageItem<T>(key: string, value: T): Promise<void> {
  await AsyncStorage.setItem(key, JSON.stringify(value));
}

/**
 * Reads and parses a JSON value from AsyncStorage, or returns `null` if absent.
 */
export async function getStorageItem<T>(key: string): Promise<T | null> {
  const raw = await AsyncStorage.getItem(key);
  if (raw === null) {
    return null;
  }
  return JSON.parse(raw) as T;
}

/**
 * Removes an entry from AsyncStorage.
 */
export async function removeStorageItem(key: string): Promise<void> {
  await AsyncStorage.removeItem(key);
}
