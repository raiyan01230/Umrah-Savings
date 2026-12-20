import { createClient, SupabaseClient, User } from "@supabase/supabase-js";
import { UserProfile, UserSettings, SavingsEntry, PackingItem } from "./types";
import defaultAvatar from "./assets/images/user_profile_pic_1783927457570.jpg";
import { defaultIslamicQuotes, IslamicQuote } from "./data/quotesData";
import {
  safeSetItem,
  safeGetItem,
  safeRemoveItem,
  compressImage,
  compressImageToBlob,
  isValidHttpUrl,
  isDataImageUrl
} from "./utils/storage";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || "https://dnqeshylcqxpsetihsgg.supabase.co";
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || "";

// Initialize Supabase Client
export const supabase: SupabaseClient = createClient(
  SUPABASE_URL,
  SUPABASE_ANON_KEY || "placeholder-anon-key-for-initialization"
);

export const isSupabaseConfigured = (): boolean => {
  return Boolean(SUPABASE_ANON_KEY && SUPABASE_ANON_KEY.trim().length > 10 && !SUPABASE_ANON_KEY.includes("placeholder"));
};

// Local storage fallback keys for seamless demo or offline testing
const LOCAL_STORAGE_ENTRIES_KEY = "umrah_savings_entries_v2";
const LOCAL_STORAGE_SETTINGS_KEY = "umrah_savings_settings_v2";
const LOCAL_STORAGE_PROFILE_KEY = "umrah_savings_profile_v2";
const LOCAL_STORAGE_USER_KEY = "umrah_savings_auth_user_v2";
const LOCAL_STORAGE_PACKING_KEY = "umrah_savings_packing_v1";
const AVATAR_BUCKET = "avatars";

/**
 * Resolves a profile photo by uploading gallery data URLs/files to Supabase Storage
 * (`avatars/{userId}/avatar.jpg`) when configured & available, and gracefully falling back
 * to a compact square-cropped JPEG data URL (stored in DB profiles table / local cache,
 * never inside Auth JWT metadata).
 */
export async function uploadAvatarToStorage(
  userId: string,
  fileOrUrl?: File | string
): Promise<string> {
  if (!fileOrUrl) return defaultAvatar;

  // If already a regular HTTP(S) URL (not a data URL or bundled asset path), keep it as-is
  if (typeof fileOrUrl === "string" && isValidHttpUrl(fileOrUrl)) {
    return fileOrUrl.trim();
  }

  // Convert File or data URL to a compact square-cropped JPEG data URL
  const isFileOrData =
    fileOrUrl instanceof File ||
    (typeof fileOrUrl === "string" && isDataImageUrl(fileOrUrl));

  if (!isFileOrData) {
    return typeof fileOrUrl === "string" ? fileOrUrl : defaultAvatar;
  }

  const compressedDataUrl = await compressImage(fileOrUrl, 256, 256, 0.78);
  const fallbackPhoto = compressedDataUrl || defaultAvatar;

  if (!isSupabaseConfigured() || userId.startsWith("local_user_") || userId.startsWith("guest_user_")) {
    return fallbackPhoto;
  }

  try {
    const blob = await compressImageToBlob(fallbackPhoto, 256, 0.8);
    if (!blob) return fallbackPhoto;

    const filePath = `${userId}/avatar.jpg`;
    const { error: uploadError } = await supabase.storage
      .from(AVATAR_BUCKET)
      .upload(filePath, blob, {
        contentType: "image/jpeg",
        upsert: true,
        cacheControl: "3600",
      });

    if (uploadError) {
      console.warn("Supabase Storage upload unavailable, using compressed DB/cache fallback:", uploadError.message);
      return fallbackPhoto;
    }

    const { data: publicData } = supabase.storage
      .from(AVATAR_BUCKET)
      .getPublicUrl(filePath);

    if (publicData?.publicUrl) {
      return `${publicData.publicUrl}?t=${Date.now()}`;
    }
    return fallbackPhoto;
  } catch (err) {
    console.warn("Avatar Storage upload error, falling back gracefully:", err);
    return fallbackPhoto;
  }
}

/* =========================================================
   AUTH UTILITIES
   ========================================================= */

export async function signUpUser(
  email: string,
  password: string,
  displayName: string,
  photoURL?: string
) {
  // Ensure photo URL is compressed if it's a data URL
  let finalPhoto = photoURL || defaultAvatar;
  if (photoURL && photoURL.startsWith("data:image")) {
    try {
      finalPhoto = await compressImage(photoURL, 250, 250, 0.7);
    } catch (e) {
      console.warn("Image compression failed during signup:", e);
    }
  }

  const createLocalFallbackUser = () => {
    const mockUser: User = {
      id: "local_user_" + Date.now(),
      app_metadata: {},
      user_metadata: { displayName, display_name: displayName, photoURL: finalPhoto, photo_url: finalPhoto },
      aud: "authenticated",
      created_at: new Date().toISOString(),
      email: email,
    };
    safeSetItem(LOCAL_STORAGE_USER_KEY, JSON.stringify(mockUser));
    safeSetItem(
      `${LOCAL_STORAGE_PROFILE_KEY}_${mockUser.id}`,
      JSON.stringify({
        uid: mockUser.id,
        displayName,
        photoURL: finalPhoto,
        email: email,
        createdAt: new Date().toISOString()
      })
    );
    return mockUser;
  };

  if (!isSupabaseConfigured()) {
    const mockUser = createLocalFallbackUser();
    return { data: { user: mockUser, session: null }, error: null };
  }

  try {
    // Only send compact HTTP(S) URLs inside Auth metadata to keep JWT headers small
    const authPhotoMeta = isValidHttpUrl(finalPhoto) ? finalPhoto : "";
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          displayName: displayName,
          display_name: displayName,
          ...(authPhotoMeta ? { photo_url: authPhotoMeta } : {}),
        },
      },
    });

    if (error) throw error;

    // Upload avatar to Supabase Storage (or keep compressed fallback) and persist profile
    if (data.user) {
      const resolvedPhoto =
        photoURL && isDataImageUrl(photoURL)
          ? await uploadAvatarToStorage(data.user.id, finalPhoto)
          : finalPhoto;

      // Save to local storage cache immediately
      safeSetItem(
        `${LOCAL_STORAGE_PROFILE_KEY}_${data.user.id}`,
        JSON.stringify({
          uid: data.user.id,
          displayName,
          photoURL: resolvedPhoto,
          email: data.user.email,
          createdAt: new Date().toISOString()
        })
      );

      try {
        await supabase.from("profiles").upsert({
          id: data.user.id,
          email: data.user.email,
          display_name: displayName,
          photo_url: resolvedPhoto,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        }, { onConflict: 'id' });

        if (isValidHttpUrl(resolvedPhoto) && resolvedPhoto !== authPhotoMeta) {
          await supabase.auth.updateUser({
            data: { displayName, display_name: displayName, photo_url: resolvedPhoto },
          });
        }

        await supabase.from("user_settings").upsert({
          user_id: data.user.id,
          goal_amount: 160000,
          currency: "BDT",
          theme: "light",
          language: "en",
          updated_at: new Date().toISOString(),
        }, { onConflict: 'user_id' });
      } catch (e) {
        console.warn("Could not insert initial profile row to Supabase table:", e);
      }
    }

    return { data, error: null };
  } catch (err: any) {
    const msg = (err?.message || "").toLowerCase();
    if (msg.includes("fetch") || msg.includes("network") || msg.includes("failed")) {
      console.warn("Network fetch failed on signUp, using local session fallback:", err);
      const mockUser = createLocalFallbackUser();
      return { data: { user: mockUser, session: null }, error: null };
    }
    throw err;
  }
}

export async function signInAsGuest(displayName: string = "Umrah Pilgrim") {
  const guestId = "guest_user_" + Date.now();
  const guestUser: User = {
    id: guestId,
    app_metadata: {},
    user_metadata: { displayName, photoURL: defaultAvatar },
    aud: "authenticated",
    created_at: new Date().toISOString(),
    email: "guest@umrahsavings.app",
  };
  safeSetItem(LOCAL_STORAGE_USER_KEY, JSON.stringify(guestUser));
  return { data: { user: guestUser, session: null }, error: null };
}

export async function signInUser(email: string, password: string) {
  const getLocalUser = () => {
    const raw = safeGetItem(LOCAL_STORAGE_USER_KEY);
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        if (parsed.email === email) return parsed;
      } catch (e) {}
    }
    const mockUser: User = {
      id: "local_user_" + Date.now(),
      app_metadata: {},
      user_metadata: { displayName: email.split("@")[0] || "Explorer", photoURL: defaultAvatar },
      aud: "authenticated",
      created_at: new Date().toISOString(),
      email: email,
    };
    safeSetItem(LOCAL_STORAGE_USER_KEY, JSON.stringify(mockUser));
    return mockUser;
  };

  if (!isSupabaseConfigured()) {
    const mockUser = getLocalUser();
    return { data: { user: mockUser, session: null }, error: null };
  }

  try {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      throw error;
    }
    return { data, error: null };
  } catch (err: any) {
    const msg = (err?.message || "").toLowerCase();
    if (msg.includes("fetch") || msg.includes("network")) {
      console.warn("Network fetch failed on signIn, falling back to local session:", err);
      const mockUser = getLocalUser();
      return { data: { user: mockUser, session: null }, error: null };
    }
    throw err;
  }
}

export async function signOutUser() {
  if (!isSupabaseConfigured()) {
    safeRemoveItem(LOCAL_STORAGE_USER_KEY);
    return { error: null };
  }
  return await supabase.auth.signOut();
}

export async function resetPasswordForUser(email: string) {
  if (!isSupabaseConfigured()) {
    return { data: {}, error: null };
  }
  const { data, error } = await supabase.auth.resetPasswordForEmail(email);
  if (error) throw error;
  return { data, error: null };
}

export async function updateUserProfile(displayName: string, photoURL?: string) {
  const safePhoto = photoURL && isValidHttpUrl(photoURL) ? photoURL.trim() : undefined;

  if (!isSupabaseConfigured()) {
    const raw = safeGetItem(LOCAL_STORAGE_USER_KEY);
    if (raw) {
      try {
        const u = JSON.parse(raw);
        u.user_metadata = {
          ...u.user_metadata,
          displayName,
          display_name: displayName,
          ...(photoURL ? { photo_url: photoURL } : {}),
        };
        safeSetItem(LOCAL_STORAGE_USER_KEY, JSON.stringify(u));
      } catch (e) {}
    }
    return { data: {}, error: null };
  }

  try {
    // Only persist clean HTTP(S) URLs in Auth metadata to avoid JWT size failures
    const { data, error } = await supabase.auth.updateUser({
      data: {
        displayName,
        display_name: displayName,
        ...(safePhoto ? { photo_url: safePhoto } : { photo_url: "" }),
      },
    });
    if (error) {
      console.warn("Auth metadata update warning:", error.message);
      return { data: {}, error: null };
    }
    return { data, error: null };
  } catch (err) {
    console.warn("Could not update Supabase Auth metadata:", err);
    return { data: {}, error: null };
  }
}

/* =========================================================
   DATABASE QUERIES & CRUD
   ========================================================= */

// 1. User Settings
export async function getUserSettings(userId: string): Promise<UserSettings> {
  const defaultSettings: UserSettings = {
    goalAmount: 160000,
    currency: "BDT",
    theme: "light",
    language: "en",
  };

  let cached: Partial<UserSettings> = {};
  const saved = safeGetItem(`${LOCAL_STORAGE_SETTINGS_KEY}_${userId}`);
  if (saved) {
    try {
      cached = JSON.parse(saved);
    } catch (e) {}
  }

  if (!isSupabaseConfigured()) {
    return { ...defaultSettings, ...cached };
  }

  try {
    const { data, error } = await supabase
      .from("user_settings")
      .select("*")
      .eq("user_id", userId)
      .maybeSingle();

    if (error || !data) {
      return { ...defaultSettings, ...cached };
    }

    return {
      goalAmount: Number(data.goal_amount) || cached.goalAmount || 160000,
      currency: data.currency || cached.currency || "BDT",
      theme: (data.theme as 'light' | 'dark') || cached.theme || "light",
      language: (data.language as 'en' | 'bn') || cached.language || "en",
      targetDate: data.target_date ?? cached.targetDate ?? "",
      estimatorBreakdown: data.estimator_breakdown ?? cached.estimatorBreakdown,
      customRates: data.custom_rates ?? cached.customRates,
    };
  } catch (err) {
    console.warn("Error getting user settings from Supabase, falling back to cache/defaults:", err);
    return { ...defaultSettings, ...cached };
  }
}

export async function saveUserSettings(userId: string, settings: UserSettings): Promise<void> {
  // Always update local cache
  safeSetItem(`${LOCAL_STORAGE_SETTINGS_KEY}_${userId}`, JSON.stringify(settings));

  if (!isSupabaseConfigured()) return;

  try {
    const { error } = await supabase.from("user_settings").upsert({
      user_id: userId,
      goal_amount: settings.goalAmount,
      currency: settings.currency,
      theme: settings.theme,
      language: settings.language,
      target_date: settings.targetDate || null,
      estimator_breakdown: settings.estimatorBreakdown || null,
      custom_rates: settings.customRates || null,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'user_id' });

    // Graceful fallback if deployed DB table hasn't added the new optional columns yet
    if (error) {
      await supabase.from("user_settings").upsert({
        user_id: userId,
        goal_amount: settings.goalAmount,
        currency: settings.currency,
        theme: settings.theme,
        language: settings.language,
        updated_at: new Date().toISOString(),
      }, { onConflict: 'user_id' });
    }
  } catch (err) {
    console.warn("Could not save settings to Supabase table:", err);
  }
}

// 2. User Profile
export async function getUserProfile(
  userId: string, 
  fallbackEmail: string = "", 
  userMetadata?: any
): Promise<UserProfile> {
  const metaName = userMetadata?.displayName || userMetadata?.display_name;
  const metaPhoto = userMetadata?.photoURL || userMetadata?.photo_url;

  // Retrieve cached local profile if present
  let localProfileName = "";
  let localProfilePhoto = "";
  const saved = safeGetItem(`${LOCAL_STORAGE_PROFILE_KEY}_${userId}`);
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      if (parsed.displayName) localProfileName = parsed.displayName;
      if (parsed.photoURL) localProfilePhoto = parsed.photoURL;
    } catch (e) {}
  }

  const initialName = localProfileName || metaName || "Explorer";
  const initialPhoto = localProfilePhoto || metaPhoto || defaultAvatar;

  const fallbackProf: UserProfile = {
    uid: userId,
    email: fallbackEmail,
    displayName: initialName,
    photoURL: initialPhoto,
    createdAt: new Date().toISOString(),
  };

  if (!isSupabaseConfigured()) {
    return fallbackProf;
  }

  try {
    const { data, error } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", userId)
      .maybeSingle();

    if (error || !data) {
      return fallbackProf;
    }

    const finalName = data.display_name && data.display_name !== "Explorer" ? data.display_name : initialName;
    const finalPhoto = data.photo_url || initialPhoto;

    return {
      uid: data.id,
      email: data.email || fallbackEmail,
      displayName: finalName,
      photoURL: finalPhoto,
      createdAt: data.created_at || new Date().toISOString(),
    };
  } catch (err) {
    console.warn("Error getting user profile from Supabase:", err);
    return fallbackProf;
  }
}

export async function saveUserProfile(
  userId: string, 
  profile: { displayName: string; photoURL: string; email?: string }
): Promise<string> {
  // Resolve avatar cleanly: upload gallery data URLs to Supabase Storage when available,
  // or fall back to a compact square-cropped JPEG data URL (never bloating Auth JWT metadata).
  const finalPhoto = profile.photoURL
    ? await uploadAvatarToStorage(userId, profile.photoURL)
    : defaultAvatar;

  const finalProfile = {
    displayName: profile.displayName,
    email: profile.email || "",
    photoURL: finalPhoto,
    uid: userId,
    createdAt: new Date().toISOString()
  };

  // Update local cache for instant UI response across reloads
  safeSetItem(
    `${LOCAL_STORAGE_PROFILE_KEY}_${userId}`,
    JSON.stringify(finalProfile)
  );

  // Update local fallback user record if applicable
  const rawLocalUser = safeGetItem(LOCAL_STORAGE_USER_KEY);
  if (rawLocalUser) {
    try {
      const u = JSON.parse(rawLocalUser);
      if (u.id === userId) {
        u.user_metadata = { 
          ...u.user_metadata, 
          displayName: profile.displayName, 
          display_name: profile.displayName, 
          photo_url: finalPhoto 
        };
        safeSetItem(LOCAL_STORAGE_USER_KEY, JSON.stringify(u));
      }
    } catch (e) {}
  }

  if (!isSupabaseConfigured()) return finalPhoto;

  try {
    // 1. Update Auth metadata only with clean HTTP(S) URLs (no base64 bloat)
    await updateUserProfile(profile.displayName, isValidHttpUrl(finalPhoto) ? finalPhoto : undefined);

    // 2. Upsert into database profiles table (accepts either public Storage URL or compact data URL fallback)
    const { error } = await supabase.from("profiles").upsert({
      id: userId,
      display_name: profile.displayName,
      photo_url: finalPhoto,
      email: profile.email,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'id' });

    if (error) {
      console.warn("Could not save profile to Supabase table:", error);
    }
  } catch (err) {
    console.warn("Could not save profile to Supabase table:", err);
  }

  return finalPhoto;
}

// 3. Savings Entries
export async function getSavingsEntries(userId: string): Promise<SavingsEntry[]> {
  if (!isSupabaseConfigured()) {
    const raw = safeGetItem(`${LOCAL_STORAGE_ENTRIES_KEY}_${userId}`);
    if (raw) {
      try {
        const parsed: SavingsEntry[] = JSON.parse(raw);
        return parsed.sort((a, b) => b.date.localeCompare(a.date));
      } catch (e) {
        return [];
      }
    }
    return [];
  }

  try {
    const { data, error } = await supabase
      .from("savings_entries")
      .select("*")
      .eq("user_id", userId)
      .order("date", { ascending: false });

    if (error) {
      console.warn("Supabase query error for savings_entries:", error);
      // Fallback to local cache if table is not yet created
      const raw = safeGetItem(`${LOCAL_STORAGE_ENTRIES_KEY}_${userId}`);
      return raw ? JSON.parse(raw) : [];
    }

    const mapped: SavingsEntry[] = (data || []).map((row: any) => ({
      id: row.id,
      date: row.date,
      day: row.day,
      dailyMoney: Number(row.daily_money) || 0,
      extraMoney: Number(row.extra_money) || 0,
      source: row.source || "Other",
      expense: Number(row.expense) || 0,
      todaySavings: Number(row.today_savings) || 0,
      notes: row.notes || "",
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }));

    // Cache to local storage
    safeSetItem(`${LOCAL_STORAGE_ENTRIES_KEY}_${userId}`, JSON.stringify(mapped));
    return mapped;
  } catch (err) {
    console.warn("Failed to fetch savings entries from Supabase:", err);
    const raw = safeGetItem(`${LOCAL_STORAGE_ENTRIES_KEY}_${userId}`);
    return raw ? JSON.parse(raw) : [];
  }
}

export async function addSavingsEntry(
  userId: string,
  entry: {
    date: string;
    day: string;
    dailyMoney: number;
    extraMoney: number;
    source: string;
    expense: number;
    notes: string;
  }
): Promise<SavingsEntry> {
  const todaySavings = entry.dailyMoney + entry.extraMoney - entry.expense;
  const newId = "entry_" + Date.now().toString() + "_" + Math.random().toString(36).substring(2, 7);

  const newEntry: SavingsEntry = {
    id: newId,
    date: entry.date,
    day: entry.day,
    dailyMoney: entry.dailyMoney,
    extraMoney: entry.extraMoney,
    source: entry.source || "Other",
    expense: entry.expense,
    todaySavings,
    notes: entry.notes || "",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  // Local storage save
  const existing = await getSavingsEntries(userId);
  const updatedList = [newEntry, ...existing.filter((e) => e.id !== newId)].sort((a, b) =>
    b.date.localeCompare(a.date)
  );
  safeSetItem(`${LOCAL_STORAGE_ENTRIES_KEY}_${userId}`, JSON.stringify(updatedList));

  if (isSupabaseConfigured()) {
    try {
      const { error } = await supabase.from("savings_entries").insert({
        id: newId,
        user_id: userId,
        date: entry.date,
        day: entry.day,
        daily_money: entry.dailyMoney,
        extra_money: entry.extraMoney,
        source: entry.source || "Other",
        expense: entry.expense,
        today_savings: todaySavings,
        notes: entry.notes || "",
        created_at: newEntry.createdAt,
        updated_at: newEntry.updatedAt,
      });

      if (error) {
        console.warn("Error inserting entry into Supabase table:", error);
      }
    } catch (e) {
      console.warn("Could not insert into Supabase table:", e);
    }
  }

  return newEntry;
}

export async function editSavingsEntry(
  userId: string,
  id: string,
  updatedData: {
    date: string;
    day: string;
    dailyMoney: number;
    extraMoney: number;
    source: string;
    expense: number;
    notes: string;
  }
): Promise<void> {
  const todaySavings = updatedData.dailyMoney + updatedData.extraMoney - updatedData.expense;
  const now = new Date().toISOString();

  // Local storage update
  const existing = await getSavingsEntries(userId);
  const updatedList = existing.map((e) => {
    if (e.id === id) {
      return {
        ...e,
        ...updatedData,
        todaySavings,
        updatedAt: now,
      };
    }
    return e;
  }).sort((a, b) => b.date.localeCompare(a.date));
  safeSetItem(`${LOCAL_STORAGE_ENTRIES_KEY}_${userId}`, JSON.stringify(updatedList));

  if (isSupabaseConfigured()) {
    try {
      await supabase
        .from("savings_entries")
        .update({
          date: updatedData.date,
          day: updatedData.day,
          daily_money: updatedData.dailyMoney,
          extra_money: updatedData.extraMoney,
          source: updatedData.source || "Other",
          expense: updatedData.expense,
          today_savings: todaySavings,
          notes: updatedData.notes || "",
          updated_at: now,
        })
        .eq("id", id)
        .eq("user_id", userId);
    } catch (e) {
      console.warn("Could not update Supabase entry:", e);
    }
  }
}

export async function removeSavingsEntry(userId: string, id: string): Promise<void> {
  // Local storage removal
  const existing = await getSavingsEntries(userId);
  const filtered = existing.filter((e) => e.id !== id);
  safeSetItem(`${LOCAL_STORAGE_ENTRIES_KEY}_${userId}`, JSON.stringify(filtered));

  if (isSupabaseConfigured()) {
    try {
      await supabase
        .from("savings_entries")
        .delete()
        .eq("id", id)
        .eq("user_id", userId);
    } catch (e) {
      console.warn("Could not delete Supabase entry:", e);
    }
  }
}

// 4. Quotes
export async function getQuotes(): Promise<IslamicQuote[]> {
  if (!isSupabaseConfigured()) {
    return defaultIslamicQuotes;
  }

  try {
    const { data, error } = await supabase.from("quotes").select("*");
    if (error || !data || data.length === 0) {
      // Seed quotes if table is empty
      try {
        for (const q of defaultIslamicQuotes) {
          await supabase.from("quotes").upsert({
            id: q.id,
            en: q.en,
            bn: q.bn,
            source: q.source,
          });
        }
      } catch (seedErr) {
        console.warn("Could not seed quotes in Supabase:", seedErr);
      }
      return defaultIslamicQuotes;
    }

    return data.map((q: any) => ({
      id: q.id,
      en: q.en,
      bn: q.bn,
      source: q.source,
    }));
  } catch (err) {
    return defaultIslamicQuotes;
  }
}

// 5. Packing Checklist Items
export async function getPackingItems(userId: string): Promise<PackingItem[] | null> {
  const saved = safeGetItem(`${LOCAL_STORAGE_PACKING_KEY}_${userId}`);
  let cached: PackingItem[] | null = null;
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) cached = parsed;
    } catch (e) {}
  }

  if (!isSupabaseConfigured()) {
    return cached;
  }

  try {
    const { data, error } = await supabase
      .from("packing_items")
      .select("*")
      .eq("user_id", userId);

    if (error || !data || data.length === 0) {
      return cached;
    }

    const mapped: PackingItem[] = data.map((item: any) => ({
      id: item.id,
      category: item.category,
      labelEn: item.label_en,
      labelBn: item.label_bn,
      checked: Boolean(item.checked),
      isCustom: Boolean(item.is_custom),
    }));
    safeSetItem(`${LOCAL_STORAGE_PACKING_KEY}_${userId}`, JSON.stringify(mapped));
    return mapped;
  } catch (err) {
    console.warn("Could not load packing items from Supabase:", err);
    return cached;
  }
}

export async function savePackingItems(userId: string, items: PackingItem[]): Promise<void> {
  safeSetItem(`${LOCAL_STORAGE_PACKING_KEY}_${userId}`, JSON.stringify(items));

  if (!isSupabaseConfigured()) return;

  try {
    const rows = items.map((item) => ({
      id: item.id,
      user_id: userId,
      category: item.category,
      label_en: item.labelEn,
      label_bn: item.labelBn,
      checked: item.checked,
      is_custom: Boolean(item.isCustom),
      updated_at: new Date().toISOString(),
    }));
    await supabase.from("packing_items").upsert(rows, { onConflict: "user_id,id" });
  } catch (err) {
    console.warn("Could not sync packing items to Supabase:", err);
  }
}

export async function deletePackingItemRemote(userId: string, itemId: string): Promise<void> {
  if (!isSupabaseConfigured()) return;
  try {
    await supabase.from("packing_items").delete().eq("user_id", userId).eq("id", itemId);
  } catch (err) {
    console.warn("Could not delete packing item from Supabase:", err);
  }
}

// 6. JSON Backup Restore Helper
export async function restoreSavingsEntries(userId: string, importedEntries: SavingsEntry[]): Promise<SavingsEntry[]> {
  const existing = await getSavingsEntries(userId);
  const mergedMap = new Map<string, SavingsEntry>();

  for (const e of existing) {
    if (e.id) mergedMap.set(e.id, e);
  }

  for (const raw of importedEntries) {
    if (!raw || !raw.date) continue;
    const dailyMoney = Number(raw.dailyMoney) || 0;
    const extraMoney = Number(raw.extraMoney) || 0;
    const expense = Number(raw.expense) || 0;
    const id = raw.id || `entry_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    mergedMap.set(id, {
      id,
      date: String(raw.date),
      day: String(raw.day || ""),
      dailyMoney,
      extraMoney,
      source: String(raw.source || "Other"),
      expense,
      todaySavings: (dailyMoney + extraMoney) - expense,
      notes: String(raw.notes || ""),
      createdAt: raw.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
  }

  const merged = Array.from(mergedMap.values()).sort((a, b) => b.date.localeCompare(a.date));
  safeSetItem(`${LOCAL_STORAGE_ENTRIES_KEY}_${userId}`, JSON.stringify(merged));

  if (isSupabaseConfigured() && merged.length > 0) {
    try {
      const payload = merged.map((e) => ({
        id: e.id,
        user_id: userId,
        date: e.date,
        day: e.day,
        daily_money: e.dailyMoney,
        extra_money: e.extraMoney,
        source: e.source,
        expense: e.expense,
        today_savings: e.todaySavings,
        notes: e.notes,
        updated_at: new Date().toISOString(),
      }));
      await supabase.from("savings_entries").upsert(payload, { onConflict: "id" });
    } catch (err) {
      console.warn("Could not batch upsert restored entries to Supabase:", err);
    }
  }

  return merged;
}
