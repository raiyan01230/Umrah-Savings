import React, { useState, useEffect, useMemo } from "react";
import { motion } from "motion/react";
import {
  Calculator,
  ArrowRightLeft,
  CheckSquare,
  Square,
  BookOpen,
  Plus,
  Trash2,
  RotateCcw,
  Target,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { EstimatorBreakdown, PackingItem, UserSettings } from "../types";
import {
  CURRENCY_LABELS,
  DEFAULT_CURRENCY_RATES,
  DEFAULT_ESTIMATOR,
  DEFAULT_PACKING_ITEMS,
  UMRAH_RITUAL_STEPS,
} from "../data/umrahData";
import { formatCurrency, formatNumber } from "../utils/helpers";
import { safeGetItem, safeSetItem } from "../utils/storage";

interface UmrahGuideTabProps {
  userId: string;
  settings: UserSettings;
  currentSavings: number;
  packingItems: PackingItem[];
  onSavePackingItems: (items: PackingItem[]) => Promise<void>;
  onDeletePackingItem: (itemId: string) => Promise<void>;
  onUpdateSettings: (next: UserSettings) => Promise<void>;
  onNotify: (text: string, type?: 'success' | 'error' | 'info') => void;
  lang: 'en' | 'bn';
}

type GuideSubTab = "estimator" | "checklist" | "rituals";
type PackingCategory = "all" | PackingItem["category"];

const COUNTER_STORAGE_KEY = "umrah_tawaf_sai_counter_v1";

export default function UmrahGuideTab({
  userId,
  settings,
  currentSavings,
  packingItems,
  onSavePackingItems,
  onDeletePackingItem,
  onUpdateSettings,
  onNotify,
  lang,
}: UmrahGuideTabProps) {
  const [subTab, setSubTab] = useState<GuideSubTab>("estimator");

  // ---------- 1. Package Cost Estimator ----------
  const [breakdown, setBreakdown] = useState<EstimatorBreakdown>(
    settings.estimatorBreakdown || DEFAULT_ESTIMATOR
  );

  useEffect(() => {
    if (settings.estimatorBreakdown) {
      setBreakdown(settings.estimatorBreakdown);
    }
  }, [settings.estimatorBreakdown]);

  const estimatedTotal = useMemo(() => {
    return (
      (Number(breakdown.flight) || 0) +
      (Number(breakdown.hotel) || 0) +
      (Number(breakdown.visa) || 0) +
      (Number(breakdown.food) || 0) +
      (Number(breakdown.transport) || 0) +
      (Number(breakdown.misc) || 0)
    );
  }, [breakdown]);

  // ---------- 2. Currency Converter ----------
  const [rates, setRates] = useState<Record<string, number>>({
    ...DEFAULT_CURRENCY_RATES,
    ...(settings.customRates || {}),
  });
  const [convAmount, setConvAmount] = useState<string>(
    String(Math.round(currentSavings || 10000))
  );
  const [fromCurr, setFromCurr] = useState<string>(settings.currency || "BDT");
  const [toCurr, setToCurr] = useState<string>(
    settings.currency === "SAR" ? "BDT" : "SAR"
  );
  const [showRatesEditor, setShowRatesEditor] = useState(false);

  useEffect(() => {
    if (settings.customRates) {
      setRates({ ...DEFAULT_CURRENCY_RATES, ...settings.customRates });
    }
  }, [settings.customRates]);

  const convertedResult = useMemo(() => {
    const amount = Number(convAmount) || 0;
    const fromRate = rates[fromCurr] || 1;
    const toRate = rates[toCurr] || 1;
    const inUsd = amount / fromRate;
    return inUsd * toRate;
  }, [convAmount, fromCurr, toCurr, rates]);

  const handleApplyGoal = async () => {
    if (estimatedTotal <= 0) return;
    await onUpdateSettings({
      ...settings,
      goalAmount: estimatedTotal,
      estimatorBreakdown: breakdown,
      customRates: rates,
    });
    onNotify(
      lang === "bn"
        ? `নতুন ওমরাহ লক্ষ্য ${formatCurrency(estimatedTotal, settings.currency, lang)} সেট করা হয়েছে!`
        : `Savings goal updated to ${formatCurrency(estimatedTotal, settings.currency, lang)}!`,
      "success"
    );
  };

  const handleSaveRates = async () => {
    await onUpdateSettings({
      ...settings,
      customRates: rates,
    });
    setShowRatesEditor(false);
    onNotify(
      lang === "bn" ? "বিনিময় হার সংরক্ষিত হয়েছে!" : "Exchange rates saved!",
      "success"
    );
  };

  const handleSwapCurrencies = () => {
    setFromCurr(toCurr);
    setToCurr(fromCurr);
  };

  // ---------- 3. Packing Checklist ----------
  const [categoryFilter, setCategoryFilter] = useState<PackingCategory>("all");
  const [newItemLabel, setNewItemLabel] = useState("");
  const [newItemCategory, setNewItemCategory] =
    useState<PackingItem["category"]>("essentials");
  const [confirmResetChecklist, setConfirmResetChecklist] = useState(false);

  const visiblePackingItems = useMemo(() => {
    if (categoryFilter === "all") return packingItems;
    return packingItems.filter((item) => item.category === categoryFilter);
  }, [packingItems, categoryFilter]);

  const checkedCount = useMemo(
    () => packingItems.filter((i) => i.checked).length,
    [packingItems]
  );

  const packingPercent =
    packingItems.length > 0
      ? Math.round((checkedCount / packingItems.length) * 100)
      : 0;

  const togglePackingItem = async (id: string) => {
    const next = packingItems.map((item) =>
      item.id === id ? { ...item, checked: !item.checked } : item
    );
    await onSavePackingItems(next);
  };

  const handleAddPackingItem = async (e: React.FormEvent) => {
    e.preventDefault();
    const label = newItemLabel.trim();
    if (!label) return;
    const customItem: PackingItem = {
      id: `custom_${Date.now()}`,
      category: newItemCategory,
      labelEn: label,
      labelBn: label,
      checked: false,
      isCustom: true,
    };
    const next = [customItem, ...packingItems];
    setNewItemLabel("");
    await onSavePackingItems(next);
    onNotify(
      lang === "bn" ? "চেকলিস্টে নতুন আইটেম যোগ হয়েছে!" : "Item added to checklist!",
      "success"
    );
  };

  const handleRemovePackingItem = async (id: string) => {
    await onDeletePackingItem(id);
  };

  const handleResetChecklist = async () => {
    const fresh = DEFAULT_PACKING_ITEMS.map((item) => ({ ...item, checked: false }));
    await onSavePackingItems(fresh);
    setConfirmResetChecklist(false);
    onNotify(
      lang === "bn" ? "চেকলিস্ট রিসেট করা হয়েছে।" : "Checklist reset to defaults.",
      "info"
    );
  };

  // ---------- 4. Ritual Guide & Tawaf / Sa'i Counter ----------
  const [expandedStep, setExpandedStep] = useState<string>("ihram");
  const [counterMode, setCounterMode] = useState<"tawaf" | "sai">("tawaf");
  const [counts, setCounts] = useState<{ tawaf: number; sai: number }>(() => {
    const saved = safeGetItem(`${COUNTER_STORAGE_KEY}_${userId}`);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        return {
          tawaf: Math.min(7, Math.max(0, Number(parsed.tawaf) || 0)),
          sai: Math.min(7, Math.max(0, Number(parsed.sai) || 0)),
        };
      } catch {}
    }
    return { tawaf: 0, sai: 0 };
  });

  useEffect(() => {
    safeSetItem(`${COUNTER_STORAGE_KEY}_${userId}`, JSON.stringify(counts));
  }, [counts, userId]);

  const activeCount = counts[counterMode];

  const handleIncrementRound = () => {
    if (activeCount >= 7) return;
    const nextCount = activeCount + 1;
    setCounts((prev) => ({ ...prev, [counterMode]: nextCount }));
    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      try {
        navigator.vibrate(nextCount === 7 ? [60, 40, 80] : 30);
      } catch {}
    }
    if (nextCount === 7) {
      onNotify(
        counterMode === "tawaf"
          ? lang === "bn"
            ? "আলহামদুলিল্লাহ! ৭ চক্কর তাওয়াফ সম্পন্ন হয়েছে।"
            : "Alhamdulillah! All 7 Tawaf circuits completed."
          : lang === "bn"
            ? "আলহামদুলিল্লাহ! ৭ চক্কর সাঈ সম্পন্ন হয়েছে।"
            : "Alhamdulillah! All 7 Sa'i laps completed.",
        "success"
      );
    }
  };

  const handleResetRound = () => {
    setCounts((prev) => ({ ...prev, [counterMode]: 0 }));
  };

  const categoryLabels: Record<PackingCategory, { en: string; bn: string }> = {
    all: { en: "All", bn: "সব" },
    documents: { en: "Documents", bn: "কাগজপত্র" },
    ihram: { en: "Ihram", bn: "ইহরাম" },
    health: { en: "Health", bn: "স্বাস্থ্য" },
    worship: { en: "Worship", bn: "ইবাদত" },
    essentials: { en: "Essentials", bn: "প্রয়োজনীয়" },
  };

  const estimatorFields: Array<{
    key: keyof EstimatorBreakdown;
    labelEn: string;
    labelBn: string;
  }> = [
    { key: "flight", labelEn: "Flight Tickets (Round-trip)", labelBn: "বিমানের টিকিট (যাওয়া-আসা)" },
    { key: "hotel", labelEn: "Hotel (Makkah & Madinah)", labelBn: "হোটেল (মক্কা ও মদিনা)" },
    { key: "visa", labelEn: "Umrah Visa & Insurance", labelBn: "ওমরাহ ভিসা ও বীমা" },
    { key: "food", labelEn: "Food & Meals", labelBn: "খাবার ও নাস্তা" },
    { key: "transport", labelEn: "Local Transport & Haramain", labelBn: "যাতায়াত ও পরিবহন" },
    { key: "misc", labelEn: "Ziyarah, Gifts & Buffer", labelBn: "জিয়ারাহ, উপহার ও অতিরিক্ত" },
  ];

  const sarEquivalentOfGoal = useMemo(() => {
    const fromRate = rates[settings.currency] || 1;
    const sarRate = rates.SAR || 3.75;
    return (estimatedTotal / fromRate) * sarRate;
  }, [estimatedTotal, settings.currency, rates]);

  return (
    <div className="space-y-6 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
      {/* Header & Sub-Tab Switcher */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-6 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            {lang === "bn" ? "ওমরাহ প্ল্যানার ও গাইড" : "Umrah Planner & Guide"}
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            {lang === "bn"
              ? "খরচ হিসাব, মুদ্রা রূপান্তর, প্যাকিং চেকলিস্ট এবং তাওয়াফ ও সাঈ কাউন্টার।"
              : "Estimate costs, convert to Riyals, track packing, and follow Umrah rituals."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 bg-slate-100 dark:bg-slate-950 p-1 rounded-xl border border-slate-200 dark:border-slate-800 w-fit">
          <button
            type="button"
            onClick={() => setSubTab("estimator")}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
              subTab === "estimator"
                ? "bg-emerald-600 text-white shadow-sm"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <Calculator className="w-3.5 h-3.5" />
            {lang === "bn" ? "খরচ ও কনভার্টার" : "Estimator & Converter"}
          </button>
          <button
            type="button"
            onClick={() => setSubTab("checklist")}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
              subTab === "checklist"
                ? "bg-emerald-600 text-white shadow-sm"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <CheckSquare className="w-3.5 h-3.5" />
            {lang === "bn"
              ? `চেকলিস্ট (${formatNumber(checkedCount, lang)}/${formatNumber(packingItems.length, lang)})`
              : `Checklist (${checkedCount}/${packingItems.length})`}
          </button>
          <button
            type="button"
            onClick={() => setSubTab("rituals")}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
              subTab === "rituals"
                ? "bg-emerald-600 text-white shadow-sm"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            {lang === "bn" ? "নিয়ম, দোয়া ও কাউন্টার" : "Rituals & Counter"}
          </button>
        </div>
      </div>

      {/* SUB-TAB 1: ESTIMATOR & CURRENCY CONVERTER */}
      {subTab === "estimator" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Package Cost Estimator */}
          <motion.section
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm space-y-5"
          >
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {lang === "bn" ? "ওমরাহ প্যাকেজ খরচ ক্যালকুলেটর" : "Umrah Package Cost Estimator"}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {lang === "bn"
                    ? `সব পরিমাণ ${settings.currency}-এ হিসাব করা হচ্ছে`
                    : `All values entered in ${settings.currency}`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBreakdown(DEFAULT_ESTIMATOR)}
                className="text-xs font-semibold text-slate-500 hover:text-emerald-600 dark:text-slate-400 dark:hover:text-emerald-400 whitespace-nowrap"
              >
                {lang === "bn" ? "ডিফল্ট" : "Reset"}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {estimatorFields.map((field) => (
                <div key={field.key}>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                    {lang === "bn" ? field.labelBn : field.labelEn}
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={breakdown[field.key]}
                    onChange={(e) =>
                      setBreakdown((prev) => ({
                        ...prev,
                        [field.key]: Math.max(0, Number(e.target.value) || 0),
                      }))
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm text-slate-900 dark:text-white tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              ))}
            </div>

            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  {lang === "bn" ? "আনুমানিক মোট খরচ" : "Estimated Total Budget"}
                </p>
                <p className="text-2xl font-bold text-slate-900 dark:text-white tabular-nums mt-0.5">
                  {formatCurrency(estimatedTotal, settings.currency, lang)}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                  ≈ {formatCurrency(sarEquivalentOfGoal, "SAR", lang)}
                </p>
              </div>
              <button
                type="button"
                onClick={handleApplyGoal}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold shadow-sm transition-colors whitespace-nowrap"
              >
                <Target className="w-4 h-4" />
                {lang === "bn" ? "লক্ষ্য হিসেবে সেট করুন" : "Apply as My Goal"}
              </button>
            </div>
          </motion.section>

          {/* Currency Converter */}
          <motion.section
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.05 }}
            className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm flex flex-col justify-between space-y-5"
          >
            <div className="space-y-4">
              <div className="border-b border-slate-100 dark:border-slate-800 pb-4">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {lang === "bn" ? "মুদ্রা রূপান্তরকারী" : "Currency Converter"}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {lang === "bn"
                    ? "মক্কা-মদিনার খরচের জন্য রিয়াল হিসাব করুন"
                    : "Plan your spending in Saudi Riyals & more"}
                </p>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    {lang === "bn" ? "পরিমাণ" : "Amount"}
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setFromCurr(settings.currency);
                      setConvAmount(String(Math.round(currentSavings)));
                    }}
                    className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline"
                  >
                    {lang === "bn" ? "আমার সঞ্চয় ব্যবহার করুন" : "Use my savings"}
                  </button>
                </div>
                <input
                  type="number"
                  min="0"
                  value={convAmount}
                  onChange={(e) => setConvAmount(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-base font-semibold text-slate-900 dark:text-white tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                    {lang === "bn" ? "থেকে" : "From"}
                  </label>
                  <select
                    value={fromCurr}
                    onChange={(e) => setFromCurr(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm text-slate-900 dark:text-white"
                  >
                    {Object.keys(DEFAULT_CURRENCY_RATES).map((code) => (
                      <option key={code} value={code} className="dark:bg-slate-900">
                        {code}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="button"
                  onClick={handleSwapCurrencies}
                  className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition-colors"
                  title={lang === "bn" ? "মুদ্রা অদলবদল" : "Swap currencies"}
                >
                  <ArrowRightLeft className="w-4 h-4" />
                </button>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                    {lang === "bn" ? "এ" : "To"}
                  </label>
                  <select
                    value={toCurr}
                    onChange={(e) => setToCurr(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm text-slate-900 dark:text-white"
                  >
                    {Object.keys(DEFAULT_CURRENCY_RATES).map((code) => (
                      <option key={code} value={code} className="dark:bg-slate-900">
                        {code}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  {lang === "bn" ? "রূপান্তরিত পরিমাণ" : "Converted Result"}
                </p>
                <p className="text-3xl font-bold text-emerald-700 dark:text-emerald-400 tabular-nums mt-1">
                  {formatCurrency(convertedResult, toCurr, lang)}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  {lang === "bn"
                    ? `১ ${fromCurr} ≈ ${formatNumber(
                        Number(((rates[toCurr] || 1) / (rates[fromCurr] || 1)).toFixed(4)),
                        lang
                      )} ${toCurr}`
                    : `1 ${fromCurr} ≈ ${((rates[toCurr] || 1) / (rates[fromCurr] || 1)).toFixed(4)} ${toCurr}`}
                </p>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setShowRatesEditor((v) => !v)}
                className="text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 flex items-center gap-1"
              >
                {showRatesEditor ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                {lang === "bn" ? "বিনিময় হার পরিবর্তন করুন (১ USD সমান)" : "Edit Exchange Rates (per 1 USD)"}
              </button>

              {showRatesEditor && (
                <div className="mt-3 space-y-2.5">
                  <div className="grid grid-cols-2 gap-2.5">
                    {Object.keys(DEFAULT_CURRENCY_RATES)
                      .filter((c) => c !== "USD")
                      .map((code) => (
                        <div key={code} className="flex items-center gap-2">
                          <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 w-9">
                            {code}
                          </span>
                          <input
                            type="number"
                            step="0.01"
                            min="0.01"
                            value={rates[code]}
                            onChange={(e) =>
                              setRates((prev) => ({
                                ...prev,
                                [code]: Math.max(0.01, Number(e.target.value) || 0.01),
                              }))
                            }
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-xs tabular-nums text-slate-900 dark:text-white"
                          />
                        </div>
                      ))}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleSaveRates}
                      className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                    >
                      {lang === "bn" ? "সংরক্ষণ করুন" : "Save Rates"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setRates(DEFAULT_CURRENCY_RATES)}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300"
                    >
                      {lang === "bn" ? "রিসেট" : "Reset"}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </motion.section>
        </div>
      )}

      {/* SUB-TAB 2: PACKING CHECKLIST */}
      {subTab === "checklist" && (
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm space-y-6"
        >
          {/* Progress & Reset Row */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
            <div className="space-y-1.5 flex-1">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {lang === "bn" ? "ওমরাহ প্যাকিং চেকলিস্ট" : "Umrah Packing Checklist"}
                </h3>
                <span className="text-sm font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                  {formatNumber(checkedCount, lang)} / {formatNumber(packingItems.length, lang)} ({formatNumber(packingPercent, lang)}%)
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-emerald-600 transition-all duration-300 rounded-full"
                  style={{ width: `${packingPercent}%` }}
                />
              </div>
            </div>

            {!confirmResetChecklist ? (
              <button
                type="button"
                onClick={() => setConfirmResetChecklist(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {lang === "bn" ? "রিসেট করুন" : "Reset List"}
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleResetChecklist}
                  className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold whitespace-nowrap"
                >
                  {lang === "bn" ? "নিশ্চিত রিসেট" : "Confirm Reset"}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmResetChecklist(false)}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300"
                >
                  {lang === "bn" ? "বাতিল" : "Cancel"}
                </button>
              </div>
            )}
          </div>

          {/* Add Custom Item Form */}
          <form onSubmit={handleAddPackingItem} className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <input
              type="text"
              value={newItemLabel}
              onChange={(e) => setNewItemLabel(e.target.value)}
              placeholder={
                lang === "bn"
                  ? "নতুন প্রয়োজনীয় জিনিস লিখুন..."
                  : "Add a custom packing item..."
              }
              className="sm:col-span-7 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
            <select
              value={newItemCategory}
              onChange={(e) =>
                setNewItemCategory(e.target.value as PackingItem["category"])
              }
              className="sm:col-span-3 px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm text-slate-900 dark:text-white"
            >
              {(["documents", "ihram", "health", "worship", "essentials"] as const).map(
                (cat) => (
                  <option key={cat} value={cat} className="dark:bg-slate-900">
                    {lang === "bn" ? categoryLabels[cat].bn : categoryLabels[cat].en}
                  </option>
                )
              )}
            </select>
            <button
              type="submit"
              className="sm:col-span-2 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              {lang === "bn" ? "যোগ করুন" : "Add"}
            </button>
          </form>

          {/* Category Filter Tabs */}
          <div className="flex flex-wrap items-center gap-1 bg-slate-100 dark:bg-slate-950 p-1 rounded-xl w-fit border border-slate-200 dark:border-slate-800">
            {(Object.keys(categoryLabels) as PackingCategory[]).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  categoryFilter === cat
                    ? "bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-300 shadow-sm"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                {lang === "bn" ? categoryLabels[cat].bn : categoryLabels[cat].en}
              </button>
            ))}
          </div>

          {/* Checklist Rows */}
          {visiblePackingItems.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-8 text-center">
              {lang === "bn"
                ? "এই বিভাগে কোনো আইটেম নেই। উপরে নতুন আইটেম যোগ করুন।"
                : "No items in this category yet. Add one above."}
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {visiblePackingItems.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 py-3 hover:bg-slate-50/60 dark:hover:bg-slate-800/30 px-2 rounded-xl transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => togglePackingItem(item.id)}
                    className="flex items-center gap-3 flex-1 text-left"
                  >
                    {item.checked ? (
                      <CheckSquare className="w-5 h-5 text-emerald-600 dark:text-emerald-400 flex-shrink-0" />
                    ) : (
                      <Square className="w-5 h-5 text-slate-400 flex-shrink-0" />
                    )}
                    <div className="min-w-0">
                      <p
                        className={`text-sm font-medium ${
                          item.checked
                            ? "line-through text-slate-400 dark:text-slate-500"
                            : "text-slate-900 dark:text-slate-100"
                        }`}
                      >
                        {lang === "bn" ? item.labelBn : item.labelEn}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {lang === "bn"
                          ? categoryLabels[item.category].bn
                          : categoryLabels[item.category].en}
                      </p>
                    </div>
                  </button>

                  {item.isCustom && (
                    <button
                      type="button"
                      onClick={() => handleRemovePackingItem(item.id)}
                      className="p-2 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
                      title={lang === "bn" ? "মুছে ফেলুন" : "Delete item"}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </motion.section>
      )}

      {/* SUB-TAB 3: RITUAL GUIDE, DUAS & TAWAF / SA'I COUNTER */}
      {subTab === "rituals" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Interactive Tawaf & Sa'i Digital Counter */}
          <motion.section
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm space-y-5 text-center"
          >
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {lang === "bn" ? "তাওয়াফ ও সাঈ ডিজিটাল কাউন্টার" : "Tawaf & Sa'i Counter"}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {lang === "bn"
                  ? "প্রতি চক্কর শেষে বৃত্তে ট্যাপ করুন (৭ চক্কর)"
                  : "Tap the counter after completing each round (7 total)"}
              </p>
            </div>

            <div className="flex items-center justify-center gap-1 bg-slate-100 dark:bg-slate-950 p-1 rounded-xl w-fit mx-auto border border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setCounterMode("tawaf")}
                className={`px-4 py-2 rounded-lg text-xs font-bold transition-colors ${
                  counterMode === "tawaf"
                    ? "bg-emerald-600 text-white shadow-sm"
                    : "text-slate-600 dark:text-slate-400"
                }`}
              >
                {lang === "bn" ? "তাওয়াফ" : "Tawaf"} ({formatNumber(counts.tawaf, lang)}/7)
              </button>
              <button
                type="button"
                onClick={() => setCounterMode("sai")}
                className={`px-4 py-2 rounded-lg text-xs font-bold transition-colors ${
                  counterMode === "sai"
                    ? "bg-emerald-600 text-white shadow-sm"
                    : "text-slate-600 dark:text-slate-400"
                }`}
              >
                {lang === "bn" ? "সাঈ" : "Sa'i"} ({formatNumber(counts.sai, lang)}/7)
              </button>
            </div>

            <button
              type="button"
              onClick={handleIncrementRound}
              disabled={activeCount >= 7}
              className={`mx-auto w-44 h-44 rounded-full border-8 flex flex-col items-center justify-center transition-transform active:scale-95 select-none shadow-md ${
                activeCount >= 7
                  ? "bg-amber-50 dark:bg-amber-950/30 border-amber-500 text-amber-700 dark:text-amber-300 cursor-default"
                  : "bg-emerald-600 hover:bg-emerald-500 border-emerald-200 dark:border-emerald-900 text-white cursor-pointer"
              }`}
            >
              <span className="text-5xl font-bold tabular-nums">
                {formatNumber(activeCount, lang)}
              </span>
              <span className="text-xs font-semibold mt-1 opacity-90">
                {activeCount >= 7
                  ? lang === "bn"
                    ? "সম্পন্ন!"
                    : "Completed!"
                  : lang === "bn"
                    ? "ট্যাপ করুন (+১)"
                    : "Tap (+1 Round)"}
              </span>
            </button>

            <div className="flex items-center justify-center gap-2">
              {[1, 2, 3, 4, 5, 6, 7].map((round) => (
                <div
                  key={round}
                  className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold tabular-nums border ${
                    round <= activeCount
                      ? "bg-amber-500 border-amber-600 text-emerald-950"
                      : "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-400"
                  }`}
                >
                  {formatNumber(round, lang)}
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={handleResetRound}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {lang === "bn" ? "কাউন্টার রিসেট করুন" : "Reset Counter"}
            </button>
          </motion.section>

          {/* Step-by-Step Umrah Ritual Guide */}
          <motion.section
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.05 }}
            className="lg:col-span-7 space-y-4"
          >
            {UMRAH_RITUAL_STEPS.map((step) => {
              const isOpen = expandedStep === step.id;
              return (
                <div
                  key={step.id}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setExpandedStep(isOpen ? "" : step.id)}
                    className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <span className="w-8 h-8 rounded-full bg-emerald-600/10 text-emerald-700 dark:text-emerald-400 font-bold text-sm flex items-center justify-center flex-shrink-0 tabular-nums">
                        {formatNumber(step.stepNumber, lang)}
                      </span>
                      <h4 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                        {lang === "bn" ? step.titleBn : step.titleEn}
                      </h4>
                    </div>
                    {isOpen ? (
                      <ChevronUp className="w-4 h-4 text-slate-500 flex-shrink-0" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-slate-500 flex-shrink-0" />
                    )}
                  </button>

                  {isOpen && (
                    <div className="px-5 pb-5 pt-1 space-y-4 border-t border-slate-100 dark:border-slate-800">
                      <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed pt-3">
                        {lang === "bn" ? step.summaryBn : step.summaryEn}
                      </p>

                      {step.arabic && (
                        <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2">
                          <p
                            dir="rtl"
                            className="text-xl sm:text-2xl leading-loose text-right font-serif text-emerald-900 dark:text-emerald-300"
                          >
                            {step.arabic}
                          </p>
                          {step.transliteration && (
                            <p className="text-xs italic text-slate-600 dark:text-slate-400">
                              {step.transliteration}
                            </p>
                          )}
                          <p className="text-xs font-medium text-slate-800 dark:text-slate-200">
                            {lang === "bn" ? step.meaningBn : step.meaningEn}
                          </p>
                        </div>
                      )}

                      <ul className="space-y-1.5">
                        {(lang === "bn" ? step.tipsBn : step.tipsEn).map((tip, idx) => (
                          <li
                            key={idx}
                            className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-400"
                          >
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 flex-shrink-0 mt-0.5" />
                            <span>{tip}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              );
            })}
          </motion.section>
        </div>
      )}
    </div>
  );
}
