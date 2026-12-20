import { EstimatorBreakdown, PackingItem } from "../types";

export const DEFAULT_ESTIMATOR: EstimatorBreakdown = {
  flight: 75000,
  hotel: 45000,
  visa: 20000,
  food: 10000,
  transport: 6000,
  misc: 4000,
};

// Default approximate conversion rates relative to 1 USD (editable by user)
export const DEFAULT_CURRENCY_RATES: Record<string, number> = {
  USD: 1,
  SAR: 3.75,
  BDT: 120,
  EUR: 0.92,
  GBP: 0.79,
};

export const CURRENCY_LABELS: Record<string, { en: string; bn: string; symbol: string }> = {
  BDT: { en: "Bangladeshi Taka", bn: "বাংলাদেশী টাকা", symbol: "৳" },
  SAR: { en: "Saudi Riyal", bn: "সৌদি রিয়াল", symbol: "SAR" },
  USD: { en: "US Dollar", bn: "ইউএস ডলার", symbol: "$" },
  EUR: { en: "Euro", bn: "ইউরো", symbol: "€" },
  GBP: { en: "British Pound", bn: "ব্রিটিশ পাউন্ড", symbol: "£" },
};

export const DEFAULT_PACKING_ITEMS: PackingItem[] = [
  // Documents
  { id: "doc_passport", category: "documents", labelEn: "Passport (6+ months validity)", labelBn: "পাসপোর্ট (কমপক্ষে ৬ মাস মেয়াদ)", checked: false },
  { id: "doc_visa", category: "documents", labelEn: "Umrah Visa & Printed Copies", labelBn: "ওমরাহ ভিসা ও প্রিন্টেড কপি", checked: false },
  { id: "doc_ticket", category: "documents", labelEn: "Flight Tickets & Hotel Vouchers", labelBn: "বিমানের টিকিট ও হোটেল বুকিং কপি", checked: false },
  { id: "doc_vaccine", category: "documents", labelEn: "Vaccination & Health Certificate", labelBn: "টিকা ও স্বাস্থ্য সনদ", checked: false },
  { id: "doc_photos", category: "documents", labelEn: "Passport-size Photos & Emergency Contacts", labelBn: "পাসপোর্ট সাইজের ছবি ও জরুরি নম্বর", checked: false },

  // Ihram & Clothing
  { id: "ihr_set", category: "ihram", labelEn: "Ihram Cloths (2 sets recommended)", labelBn: "ইহরামের কাপড় (২ সেট হলে ভালো)", checked: false },
  { id: "ihr_belt", category: "ihram", labelEn: "Ihram Belt & Safety Pins", labelBn: "ইহরাম বেল্ট ও সেফটি পিন", checked: false },
  { id: "ihr_sandals", category: "ihram", labelEn: "Slip-on Sandals (ankle exposed for men)", labelBn: "খোলা স্যান্ডেল (পুরুষদের টাকনু খোলা)", checked: false },
  { id: "ihr_modest", category: "ihram", labelEn: "Comfortable Modest Clothes & Shawl", labelBn: "আরামদায়ক শালীন পোশাক ও চাদর", checked: false },
  { id: "ihr_shoe_bag", category: "ihram", labelEn: "Drawstring Shoe Bag for Haram", labelBn: "মসজিদে জুতা রাখার ব্যাগ", checked: false },

  // Health & Hygiene
  { id: "hlt_unscented", category: "health", labelEn: "Unscented Soap, Shampoo & Lotion", labelBn: "সুগন্ধিবিহীন সাবান, শ্যাম্পু ও লোশন", checked: false },
  { id: "hlt_meds", category: "health", labelEn: "Personal Prescription Medicines & ORS", labelBn: "প্রয়োজনীয় ওষুধ ও স্যালাইন", checked: false },
  { id: "hlt_balm", category: "health", labelEn: "Petroleum Jelly / Foot Blister Balm", labelBn: "পেট্রোলিয়াম জেলি / পায়ের ফোস্কার মলম", checked: false },
  { id: "hlt_bottle", category: "health", labelEn: "Refillable Water Bottle & Nail Clipper", labelBn: "পানির বোতল ও নেইল কাটার", checked: false },

  // Worship & Study
  { id: "wrp_dua", category: "worship", labelEn: "Pocket Dua Book / Umrah Guide", labelBn: "পকেট দোয়ার বই / ওমরাহ গাইড", checked: false },
  { id: "wrp_mat", category: "worship", labelEn: "Lightweight Travel Prayer Mat", labelBn: "হালকা ভ্রমণ জায়নামাজ", checked: false },
  { id: "wrp_tasbih", category: "worship", labelEn: "Digital Tasbih / Counter", labelBn: "ডিজিটাল তাসবিহ / কাউন্টার", checked: false },
  { id: "wrp_quran", category: "worship", labelEn: "Pocket Quran or Offline App", labelBn: "পকেট কুরআন বা অফলাইন অ্যাপ", checked: false },

  // Essentials & Electronics
  { id: "ess_adapter", category: "essentials", labelEn: "Type G Saudi Power Adapter & Charger", labelBn: "সৌদি টাইপ-জি অ্যাডাপ্টার ও চার্জার", checked: false },
  { id: "ess_powerbank", category: "essentials", labelEn: "Power Bank & Extra Cable", labelBn: "পাওয়ার ব্যাংক ও অতিরিক্ত ক্যাবল", checked: false },
  { id: "ess_currency", category: "essentials", labelEn: "Saudi Riyal Cash & International Card", labelBn: "সৌদি রিয়াল ক্যাশ ও ইন্টারন্যাশনাল কার্ড", checked: false },
  { id: "ess_bag", category: "essentials", labelEn: "Cross-body Waist Pouch for Valuables", labelBn: "টাকা ও কাগজের জন্য কোমরের ব্যাগ", checked: false },
];

export interface RitualStep {
  id: string;
  stepNumber: number;
  titleEn: string;
  titleBn: string;
  summaryEn: string;
  summaryBn: string;
  arabic?: string;
  transliteration?: string;
  meaningEn?: string;
  meaningBn?: string;
  tipsEn: string[];
  tipsBn: string[];
}

export const UMRAH_RITUAL_STEPS: RitualStep[] = [
  {
    id: "ihram",
    stepNumber: 1,
    titleEn: "Ihram & Niyyah (Miqat)",
    titleBn: "ইহরাম ও নিয়ত (মীকাত)",
    summaryEn:
      "Perform ghusl or wudu before reaching the Miqat, put on your Ihram garments, make the intention for Umrah, and begin reciting the Talbiyah.",
    summaryBn:
      "মীকাতে পৌঁছানোর আগে গোসল বা অজু করে ইহরামের কাপড় পরিধান করুন, ওমরাহর নিয়ত করুন এবং তালবিয়া পাঠ শুরু করুন।",
    arabic:
      "لَبَّيْكَ اللَّهُمَّ لَبَّيْكَ، لَبَّيْكَ لَا شَرِيكَ لَكَ لَبَّيْكَ، إِنَّ الْحَمْدَ وَالنِّعْمَةَ لَكَ وَالْمُلْكَ، لَا شَرِيكَ لَكَ",
    transliteration:
      "Labbayk Allahumma labbayk, labbayka la shareeka laka labbayk. Innal-hamda wan-ni'mata laka wal-mulk, la shareeka lak.",
    meaningEn:
      "Here I am, O Allah, here I am. You have no partner, here I am. Surely all praise, grace, and sovereignty belong to You.",
    meaningBn:
      "হাজির হে আল্লাহ, আমি হাজির। আপনার কোনো শরিক নেই, আমি হাজির। নিশ্চয়ই সকল প্রশংসা, নিয়ামত ও রাজত্ব আপনারই।",
    tipsEn: [
      "Avoid scented soap, perfume, cutting hair or nails once in Ihram.",
      "Keep reciting Talbiyah calmly until you reach the Ka'bah to begin Tawaf.",
    ],
    tipsBn: [
      "ইহরাম অবস্থায় সুগন্ধি, চুল বা নখ কাটা থেকে বিরত থাকুন।",
      "তাওয়াফ শুরু করা পর্যন্ত ধীরস্থিরভাবে তালবিয়া পাঠ করতে থাকুন।",
    ],
  },
  {
    id: "tawaf",
    stepNumber: 2,
    titleEn: "Tawaf (7 Circuits around Ka'bah)",
    titleBn: "তাওয়াফ (কাবা শরীফ ৭ বার প্রদক্ষিণ)",
    summaryEn:
      "Be in a state of wudu. Start aligned with the Black Stone (Hajar al-Aswad), keep the Ka'bah to your left, and complete 7 counter-clockwise circuits. Offer 2 rak'ahs behind Maqam Ibrahim if possible, then drink Zamzam.",
    summaryBn:
      "অজু অবস্থায় হাজরে আসওয়াদ বরাবর থেকে শুরু করুন। কাবা শরীফকে বাম পাশে রেখে ৭ বার প্রদক্ষিণ করুন। এরপর মাকামে ইব্রাহিমের পেছনে ২ রাকাত নামাজ পড়ে জমজমের পানি পান করুন।",
    arabic:
      "رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الْآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ",
    transliteration:
      "Rabbana atina fid-dunya hasanatan wa fil-akhirati hasanatan wa qina 'adhaban-nar.",
    meaningEn:
      "Our Lord, grant us good in this world and good in the Hereafter, and protect us from the punishment of the Fire.",
    meaningBn:
      "হে আমাদের রব! আমাদেরকে দুনিয়াতে কল্যাণ দান করুন এবং আখিরাতেও কল্যাণ দান করুন এবং আমাদেরকে জাহান্নামের আজাব থেকে রক্ষা করুন।",
    tipsEn: [
      "Recite the dua above between Rukn al-Yamani and Hajar al-Aswad.",
      "Use the digital round counter below so you never lose track of your circuits.",
    ],
    tipsBn: [
      "রুকনে ইয়ামানি ও হাজরে আসওয়াদের মাঝখানে উপরের দোয়াটি পড়ুন।",
      "চক্কর গণনা ঠিক রাখতে নিচের ডিজিটাল কাউন্টার ব্যবহার করুন।",
    ],
  },
  {
    id: "sai",
    stepNumber: 3,
    titleEn: "Sa'i (Safa & Marwah — 7 Laps)",
    titleBn: "সাঈ (সাফা ও মারওয়া — ৭ চক্কর)",
    summaryEn:
      "Proceed to Mount Safa, face the Ka'bah, make dua, and walk toward Marwah (Lap 1). Return from Marwah to Safa (Lap 2). Complete 7 total laps, finishing at Marwah.",
    summaryBn:
      "সাফা পাহাড়ে গিয়ে কাবার দিকে ফিরে দোয়া করুন এবং মারওয়ার দিকে হাঁটুন (১ম চক্কর)। মারওয়া থেকে সাফায় ফিরলে ২য় চক্কর হবে। এভাবে ৭ চক্কর মারওয়ায় শেষ করুন।",
    arabic:
      "إِنَّ الصَّفَا وَالْمَرْوَةَ مِنْ شَعَائِرِ اللَّهِ",
    transliteration:
      "Innas-Safa wal-Marwata min sha'a'irillah.",
    meaningEn:
      "Indeed, as-Safa and al-Marwah are among the symbols of Allah.",
    meaningBn:
      "নিশ্চয়ই সাফা ও মারওয়া আল্লাহর নিদর্শনসমূহের অন্তর্ভুক্ত।",
    tipsEn: [
      "Men jog lightly only between the green fluorescent markers on the ground floor.",
      "Stay hydrated with Zamzam stations located along the Masa'a.",
    ],
    tipsBn: [
      "শুধু সবুজ আলোর মধ্যবর্তী অংশে পুরুষরা সামান্য দ্রুত হাঁটবেন।",
      "সাঈ করার সময় মাঝে মাঝে জমজমের পানি পান করুন।",
    ],
  },
  {
    id: "halq",
    stepNumber: 4,
    titleEn: "Halq or Taqsir (Hair Shaving / Trimming)",
    titleBn: "হলক বা কসর (মাথা মুণ্ডানো / চুল ছোট করা)",
    summaryEn:
      "After finishing the 7th lap at Marwah, men shave the head completely (Halq, preferred) or trim hair evenly all around (Taqsir). Women trim a fingertip length (about 1–2 cm) from the ends of their hair.",
    summaryBn:
      "মারওয়ায় ৭ম চক্কর শেষ করে পুরুষরা সম্পূর্ণ মাথা মুণ্ডাবেন (হলক, উত্তম) অথবা সব দিকের চুল সমানভাবে ছোট করবেন (কসর)। নারীরা চুলের আগা থেকে আঙুলের এক কর পরিমাণ কাটবেন।",
    arabic: "اَلْحَمْدُ لِلّٰهِ الَّذِيْ بِنِعْمَتِهِ تَتِمُّ الصَّالِحَاتُ",
    transliteration: "Alhamdulillahil-ladhi bi-ni'matihi tatimmus-salihat.",
    meaningEn:
      "All praise is due to Allah, by Whose grace good deeds are completed.",
    meaningBn:
      "সকল প্রশংসা আল্লাহর জন্য, যাঁর অনুগ্রহে সকল ভালো কাজ পূর্ণতা লাভ করে।",
    tipsEn: [
      "Use licensed barbershops near the Haram for clean, safe razors.",
      "Once done, your Umrah is complete and Ihram restrictions are lifted. May Allah accept it!",
    ],
    tipsBn: [
      "পরিচ্ছন্ন ও নতুন ব্লেডের জন্য হারামের কাছাকাছি অনুমোদিত সেলুন ব্যবহার করুন।",
      "এর মাধ্যমে আপনার ওমরাহ সম্পন্ন হলো এবং ইহরামের নিষেধাজ্ঞা শেষ হলো। আল্লাহ কবুল করুন!",
    ],
  },
];
