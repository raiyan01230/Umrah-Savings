import React, { useState } from "react";
import { motion } from "motion/react";
import { Settings, Target, Coins, Camera, User, Upload, Trash2, CalendarClock } from "lucide-react";
import { translations } from "../utils/translations";
import { UserSettings } from "../types";
import defaultAvatar from "../assets/images/user_profile_pic_1783927457570.jpg";
import { compressImage, isDataImageUrl, isValidHttpUrl } from "../utils/storage";

interface SettingsTabProps {
  settings: UserSettings;
  profile: any;
  onSaveSettings: (settings: UserSettings) => Promise<void>;
  onSaveProfile: (displayName: string, photoURL: string) => Promise<void>;
  lang: 'en' | 'bn';
}

export default function SettingsTab({
  settings,
  profile,
  onSaveSettings,
  onSaveProfile,
  lang
}: SettingsTabProps) {
  const t = translations[lang];

  // Settings states
  const [goalAmount, setGoalAmount] = useState<number>(settings.goalAmount || 160000);
  const [currency, setCurrency] = useState<string>(settings.currency || "BDT");
  const [theme, setTheme] = useState<'light' | 'dark'>(settings.theme || "light");
  const [currentLang, setCurrentLang] = useState<'en' | 'bn'>(settings.language || "en");
  const [targetDate, setTargetDate] = useState<string>(settings.targetDate || "");

  // Profile states
  const [displayName, setDisplayName] = useState<string>(profile?.displayName || "");
  const [photoURL, setPhotoURL] = useState<string>(profile?.photoURL || "");
  const [urlInputError, setUrlInputError] = useState<string>("");
  const [photoLoadError, setPhotoLoadError] = useState<boolean>(false);
  const [processingPhoto, setProcessingPhoto] = useState<boolean>(false);

  // Sync state when profile or settings props update from database
  React.useEffect(() => {
    if (profile?.displayName) setDisplayName(profile.displayName);
    if (profile?.photoURL) {
      setPhotoURL(profile.photoURL);
      setPhotoLoadError(false);
    }
  }, [profile?.displayName, profile?.photoURL]);

  React.useEffect(() => {
    if (settings.goalAmount) setGoalAmount(settings.goalAmount);
    if (settings.currency) setCurrency(settings.currency);
    if (settings.theme) setTheme(settings.theme);
    if (settings.language) setCurrentLang(settings.language);
    setTargetDate(settings.targetDate || "");
  }, [settings.goalAmount, settings.currency, settings.theme, settings.language, settings.targetDate]);

  const [savingSettings, setSavingSettings] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);

  const isGalleryDataUrl = isDataImageUrl(photoURL);
  const displayedAvatar = !photoURL || photoLoadError ? defaultAvatar : photoURL;

  const handleImageFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setProcessingPhoto(true);
    setUrlInputError("");
    setPhotoLoadError(false);
    try {
      const compressed = await compressImage(file, 256, 256, 0.78);
      if (!compressed) {
        setUrlInputError(
          lang === 'bn'
            ? "এই ছবিটি পড়া যায়নি। অনুগ্রহ করে JPG বা PNG ছবি নির্বাচন করুন।"
            : "Could not read this image. Please choose a JPG or PNG photo."
        );
        return;
      }
      setPhotoURL(compressed);
    } catch (err) {
      console.warn("Error compressing image in settings:", err);
      setUrlInputError(
        lang === 'bn'
          ? "ছবি প্রসেস করতে সমস্যা হয়েছে।"
          : "Failed to process image. Please try another file."
      );
    } finally {
      setProcessingPhoto(false);
      e.target.value = "";
    }
  };

  const handleManualUrlChange = (value: string) => {
    setPhotoURL(value);
    setPhotoLoadError(false);
    setUrlInputError("");
  };

  const handleRemovePhoto = () => {
    setPhotoURL("");
    setPhotoLoadError(false);
    setUrlInputError("");
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      await onSaveSettings({
        ...settings,
        goalAmount,
        currency,
        theme,
        language: currentLang,
        targetDate: targetDate || ""
      });
    } catch (err) {
      console.error(err);
    } finally {
      setSavingSettings(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setUrlInputError("");

    const trimmedPhoto = photoURL.trim();
    if (
      trimmedPhoto &&
      !isDataImageUrl(trimmedPhoto) &&
      trimmedPhoto !== defaultAvatar &&
      !trimmedPhoto.startsWith("/") &&
      !isValidHttpUrl(trimmedPhoto)
    ) {
      setUrlInputError(
        lang === 'bn'
          ? "দয়া করে সঠিক https:// ছবির লিংক দিন অথবা গ্যালারি থেকে আপলোড করুন।"
          : "Please enter a valid https:// image URL or upload directly from your gallery."
      );
      return;
    }

    setSavingProfile(true);
    try {
      await onSaveProfile(displayName.trim(), trimmedPhoto || defaultAvatar);
    } catch (err) {
      console.error(err);
    } finally {
      setSavingProfile(false);
    }
  };

  const currencies = [
    { code: "BDT", name: lang === 'bn' ? "বাংলাদেশী টাকা" : "Bangladeshi Taka" },
    { code: "USD", name: lang === 'bn' ? "ইউএস ডলার" : "US Dollar" },
    { code: "SAR", name: lang === 'bn' ? "সৌদি রিয়াল" : "Saudi Riyal" },
    { code: "EUR", name: lang === 'bn' ? "ইউরো" : "Euro" },
    { code: "GBP", name: lang === 'bn' ? "ব্রিটিশ পাউন্ড" : "British Pound" }
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
      
      {/* COLUMN 1: ACCOUNT PROFILE SETTINGS */}
      <motion.div
        initial={{ opacity: 0, x: -15 }}
        animate={{ opacity: 1, x: 0 }}
        className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-sm p-6 sm:p-8 flex flex-col justify-between"
      >
        <form onSubmit={handleSaveProfile} className="space-y-6">
          <div className="flex items-center gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
            <div className="p-2 bg-amber-500/10 text-amber-600 dark:text-amber-400 rounded-xl">
              <User className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                {t.profile}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {lang === 'bn' ? 'আপনার প্রোফাইল তথ্য ও ছবি পরিবর্তন করুন' : 'Update your display name and profile photo'}
              </p>
            </div>
          </div>

          {/* Picture upload & square-cropped circular display */}
          <div className="flex flex-col items-center gap-3 py-2">
            <div className="relative group">
              <img
                src={displayedAvatar}
                alt={displayName || profile?.email || (lang === 'bn' ? "প্রোফাইল ছবি" : "User profile photo")}
                referrerPolicy="no-referrer"
                onError={() => setPhotoLoadError(true)}
                className="w-24 h-24 rounded-full object-cover border-4 border-emerald-500/20 shadow-md bg-slate-100 dark:bg-slate-800"
              />
              <input
                type="file"
                accept="image/*"
                id="settings-avatar-file-input"
                className="hidden"
                onChange={handleImageFileUpload}
              />
              <label
                htmlFor="settings-avatar-file-input"
                className="absolute bottom-0 right-0 p-2 bg-emerald-600 hover:bg-emerald-500 rounded-full text-white shadow cursor-pointer transition-transform hover:scale-105"
                title={lang === 'bn' ? "গ্যালারি থেকে ছবি আপলোড করুন" : "Upload photo from gallery"}
              >
                <Camera className="w-4 h-4" />
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2">
              <label
                htmlFor="settings-avatar-file-input"
                className="cursor-pointer inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 rounded-xl text-xs font-semibold transition-colors border border-emerald-200 dark:border-emerald-800 whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5" />
                {processingPhoto
                  ? (lang === 'bn' ? "প্রসেস হচ্ছে..." : "Processing...")
                  : (lang === 'bn' ? "গ্যালারি থেকে নির্বাচন" : "Upload from Gallery")}
              </label>

              {photoURL && photoURL !== defaultAvatar && (
                <button
                  type="button"
                  onClick={handleRemovePhoto}
                  className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-xl border border-rose-200 dark:border-rose-900/60 transition-colors whitespace-nowrap"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  {lang === 'bn' ? "মুছুন" : "Remove"}
                </button>
              )}
            </div>

            <p className="text-xs text-slate-500 dark:text-slate-400">
              {profile?.email}
            </p>
          </div>

          {/* Name input */}
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">
              {t.displayName}
            </label>
            <input
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="block w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm text-slate-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          {/* Photo URL (kept clean from base64 gallery strings) */}
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">
              {t.photoUrl}
            </label>
            <input
              type="text"
              inputMode="url"
              value={isGalleryDataUrl ? "" : photoURL === defaultAvatar ? "" : photoURL}
              onChange={(e) => handleManualUrlChange(e.target.value)}
              placeholder={
                isGalleryDataUrl
                  ? (lang === 'bn' ? "গ্যালারি ছবি নির্বাচিত — সেভ করতে নিচের বাটনে চাপুন" : "Gallery photo selected — click Update Profile to save")
                  : "https://..."
              }
              className="block w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm text-slate-950 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
            {isGalleryDataUrl && (
              <p className="mt-1.5 text-xs text-emerald-700 dark:text-emerald-400">
                {lang === 'bn'
                  ? "গ্যালারি ছবি স্বয়ংক্রিয়ভাবে ক্রপ ও কমপ্রেস করা হয়েছে। সংরক্ষণ করতে 'প্রোফাইল আপডেট করুন' চাপুন।"
                  : "Photo cropped and compressed cleanly. Click Update Profile to save it."}
              </p>
            )}
            {urlInputError && (
              <p className="mt-1.5 text-xs text-rose-600 dark:text-rose-400">
                {urlInputError}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={savingProfile || processingPhoto}
            className="w-full py-3 px-4 rounded-xl font-bold bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white shadow-md transition-colors text-sm"
          >
            {savingProfile ? t.saving : t.updateProfile}
          </button>
        </form>
      </motion.div>

      {/* COLUMN 2: APPLICATION SETTINGS (GOAL, TARGET DATE, CURRENCY, THEME) */}
      <motion.div
        initial={{ opacity: 0, x: 15 }}
        animate={{ opacity: 1, x: 0 }}
        className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-sm p-6 sm:p-8"
      >
        <form onSubmit={handleSaveSettings} className="space-y-6">
          <div className="flex items-center gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
            <div className="p-2 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 rounded-xl">
              <Settings className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                {t.settings}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {lang === 'bn' ? 'ওমরাহ সঞ্চয় লক্ষ্যমাত্রা, যাত্রার তারিখ ও থিম সেটিংস' : 'Configure savings goal, departure countdown, and visual themes'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            {/* Goal Amount */}
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">
                {t.goalAmount}
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-emerald-500">
                  <Target className="w-4 h-4" />
                </div>
                <input
                  type="number"
                  required
                  min="1"
                  value={goalAmount}
                  onChange={(e) => setGoalAmount(Number(e.target.value) || 0)}
                  className="block w-full pl-10 pr-3 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm text-slate-950 dark:text-white tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>

            {/* Target Departure Date */}
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">
                {t.targetDate}
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-amber-500">
                  <CalendarClock className="w-4 h-4" />
                </div>
                <input
                  type="date"
                  value={targetDate}
                  onChange={(e) => setTargetDate(e.target.value)}
                  className="block w-full pl-10 pr-3 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm text-slate-950 dark:text-white tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>
          </div>

          {/* Currency selection */}
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">
              {t.currency}
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-emerald-500">
                <Coins className="w-4 h-4" />
              </div>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="block w-full pl-10 pr-3 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm text-slate-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                {currencies.map((curr) => (
                  <option key={curr.code} value={curr.code} className="dark:bg-slate-950">
                    {curr.code} — {curr.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            {/* Language selection toggle */}
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">
                {t.language}
              </label>
              <div className="flex items-center space-x-2 bg-slate-50 dark:bg-slate-950 p-1 rounded-xl w-fit border border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setCurrentLang('en')}
                  className={`px-4 py-2 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
                    currentLang === 'en'
                      ? "bg-emerald-600 text-white shadow-sm"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  English
                </button>
                <button
                  type="button"
                  onClick={() => setCurrentLang('bn')}
                  className={`px-4 py-2 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
                    currentLang === 'bn'
                      ? "bg-emerald-600 text-white shadow-sm"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  বাংলা (Bangla)
                </button>
              </div>
            </div>

            {/* Theme selection toggles */}
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">
                {t.theme}
              </label>
              <div className="flex items-center space-x-2 bg-slate-50 dark:bg-slate-950 p-1 rounded-xl w-fit border border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setTheme('light')}
                  className={`px-4 py-2 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
                    theme === 'light'
                      ? "bg-emerald-600 text-white shadow-sm"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  {t.light}
                </button>
                <button
                  type="button"
                  onClick={() => setTheme('dark')}
                  className={`px-4 py-2 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
                    theme === 'dark'
                      ? "bg-emerald-600 text-white shadow-sm"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  {t.dark}
                </button>
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={savingSettings}
            className="w-full py-3 px-4 rounded-xl font-bold bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white shadow-md transition-colors text-sm"
          >
            {savingSettings ? t.saving : t.saveSettings}
          </button>
        </form>
      </motion.div>
    </div>
  );
}
