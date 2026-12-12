// Hermes (Android) tidak punya crypto.getRandomValues; dipakai untuk UUID v7 dan salt PIN.
import { getRandomValues } from 'expo-crypto';

const g = globalThis as { crypto?: { getRandomValues?: unknown } };
if (!g.crypto) g.crypto = {};
if (!g.crypto.getRandomValues) g.crypto.getRandomValues = getRandomValues;
