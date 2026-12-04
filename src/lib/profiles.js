import { get, set } from 'idb-keyval';

const PROFILES_KEY = 'win32_profiles';

function makeId() {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
    return 'user-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 9);
}

export async function ensureProfiles() {
    let profiles = await get(PROFILES_KEY);
    if (!Array.isArray(profiles) || profiles.length === 0) {
        profiles = [{ id: 'default', name: 'Owner', createdAt: Date.now() }];
        await set(PROFILES_KEY, profiles);
    }
    return profiles;
}

export async function createProfile(name) {
    const cleanName = String(name || '').trim().slice(0, 24);
    if (!cleanName) throw new Error('Enter a user name.');
    const profiles = await ensureProfiles();
    if (profiles.some(profile => profile.name.toLowerCase() === cleanName.toLowerCase())) {
        throw new Error('A user with this name already exists.');
    }
    const profile = { id: makeId(), name: cleanName, createdAt: Date.now() };
    await set(PROFILES_KEY, [...profiles, profile]);
    return profile;
}

export function driveKey(profileId) {
    return 'hard_drive_user_' + profileId;
}

export function wallpaperKey(profileId) {
    return 'wallpaper_user_' + profileId;
}

export function activeProfileId() {
    if (typeof localStorage === 'undefined') return 'default';
    return localStorage.getItem('active_user_id') || 'default';
}
