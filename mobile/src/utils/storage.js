/**
 * storage.js
 * Centralized AsyncStorage persistence service with JSON serialization & parsing.
 *
 * Provides safe asynchronous key-value persistence for:
 * - Offline form drafts (e.g. Asset creation drafts)
 * - User preferences and filter settings across sessions
 */

import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Persist an arbitrary object/value to AsyncStorage with JSON serialization.
 */
export async function saveItem(key, value) {
  try {
    const serialized = JSON.stringify(value);
    await AsyncStorage.setItem(key, serialized);
  } catch (err) {
    console.warn(`[Storage] Failed to save key "${key}":`, err?.message);
  }
}

/**
 * Retrieve and parse JSON data from AsyncStorage.
 */
export async function getItem(key, fallback = null) {
  try {
    const raw = await AsyncStorage.getItem(key);
    if (raw === null) return fallback;
    return JSON.parse(raw);
  } catch (err) {
    console.warn(`[Storage] Failed to load/parse key "${key}":`, err?.message);
    return fallback;
  }
}

/**
 * Remove an item from AsyncStorage.
 */
export async function removeItem(key) {
  try {
    await AsyncStorage.removeItem(key);
  } catch (err) {
    console.warn(`[Storage] Failed to remove key "${key}":`, err?.message);
  }
}

// ================= Form Drafts Helpers ================= //

export async function saveDraft(formName, data) {
  return saveItem(`draft_${formName}`, {
    data,
    savedAt: new Date().toISOString(),
  });
}

export async function loadDraft(formName) {
  return getItem(`draft_${formName}`, null);
}

export async function clearDraft(formName) {
  return removeItem(`draft_${formName}`);
}

// ================= Preferences Helpers ================= //

export async function savePreference(key, value) {
  return saveItem(`pref_${key}`, value);
}

export async function loadPreference(key, defaultValue = null) {
  return getItem(`pref_${key}`, defaultValue);
}
