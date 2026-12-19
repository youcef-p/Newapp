// English + Arabic strings. Every key must exist in both languages (enforced by tests).
export const STRINGS = {
  en: {
    "app.name": "Mawadda",
    "app.tagline": "A private space for the two of you",
    "nav.picker": "Pick",
    "nav.library": "Library",
    "nav.settings": "Settings",

    "picker.empty": "Tap Spin to pick a position",
    "picker.spin": "Spin",
    "picker.spinAgain": "Spin again",
    "picker.back": "Back",
    "picker.hide": "Not for us",
    "picker.filters": "Filters",
    "picker.pool": "{n} in the pool",
    "picker.poolEmpty": "No positions match your filters.",
    "picker.hidden": "Hidden. You can restore it from Library › Hidden.",

    "media.reveal": "Tap to reveal",
    "media.animation": "Animation",
    "media.image": "Image",
    "media.rotated": "Mirrored view (180°)",

    "common.favorite": "Favorite",
    "common.unfavorite": "Unfavorite",
    "common.restore": "Restore",
    "common.close": "Close",
    "common.done": "Done",
    "common.reset": "Reset",
    "common.prev": "Previous",
    "common.next": "Next",
    "common.all": "All",
    "common.favorites": "Favorites",
    "common.hidden": "Hidden",
    "common.count": "{n} items",

    "library.search": "Search positions…",
    "library.none": "Nothing here yet.",

    "filters.title": "Filters",
    "filters.categories": "Categories",
    "filters.videoOnly": "Only positions with animation",
    "filters.favOnly": "Favorites only",
    "filters.selectAll": "Select all",
    "filters.clear": "Clear",

    "settings.title": "Settings",
    "settings.language": "Language",
    "settings.blur": "Blur images until tapped",
    "settings.blurHint": "Keeps the screen discreet if someone glances at it.",
    "settings.categories": "Categories",
    "settings.categoriesHint": "Turn off any category you don't want to appear anywhere in the app.",
    "settings.data": "Your data",
    "settings.clearPrefs": "Clear favorites and hidden list",
    "settings.clearConfirm": "Clear all favorites and the hidden list?",
    "settings.cleared": "Cleared.",
    "settings.about": "About",
    "settings.offline": "Works fully offline. Nothing is sent anywhere; everything stays on this device.",
    "settings.version": "Version {v}",

    "error.load": "Could not load the app data.",
  },
  ar: {
    "app.name": "مودة",
    "app.tagline": "مساحة خاصة لكما",
    "nav.picker": "اختيار",
    "nav.library": "المكتبة",
    "nav.settings": "الإعدادات",

    "picker.empty": "اضغط «اختر» لاختيار وضعية",
    "picker.spin": "اختر",
    "picker.spinAgain": "اختر مجددًا",
    "picker.back": "السابق",
    "picker.hide": "لا يناسبنا",
    "picker.filters": "تصفية",
    "picker.pool": "{n} في القائمة",
    "picker.poolEmpty": "لا توجد وضعيات تطابق التصفية.",
    "picker.hidden": "تم الإخفاء. يمكنك استعادتها من المكتبة › المخفية.",

    "media.reveal": "اضغط للإظهار",
    "media.animation": "حركة",
    "media.image": "صورة",
    "media.rotated": "عرض معكوس (180°)",

    "common.favorite": "إضافة للمفضلة",
    "common.unfavorite": "إزالة من المفضلة",
    "common.restore": "استعادة",
    "common.close": "إغلاق",
    "common.done": "تم",
    "common.reset": "إعادة ضبط",
    "common.prev": "السابق",
    "common.next": "التالي",
    "common.all": "الكل",
    "common.favorites": "المفضلة",
    "common.hidden": "المخفية",
    "common.count": "{n} عنصر",

    "library.search": "ابحث عن وضعية…",
    "library.none": "لا يوجد شيء هنا بعد.",

    "filters.title": "التصفية",
    "filters.categories": "الفئات",
    "filters.videoOnly": "الوضعيات التي لها حركة فقط",
    "filters.favOnly": "المفضلة فقط",
    "filters.selectAll": "تحديد الكل",
    "filters.clear": "مسح",

    "settings.title": "الإعدادات",
    "settings.language": "اللغة",
    "settings.blur": "تمويه الصور حتى الضغط عليها",
    "settings.blurHint": "يحافظ على خصوصية الشاشة إذا نظر إليها أحد.",
    "settings.categories": "الفئات",
    "settings.categoriesHint": "أوقف أي فئة لا تريد ظهورها في أي مكان داخل التطبيق.",
    "settings.data": "بياناتك",
    "settings.clearPrefs": "مسح المفضلة والقائمة المخفية",
    "settings.clearConfirm": "هل تريد مسح كل المفضلة والقائمة المخفية؟",
    "settings.cleared": "تم المسح.",
    "settings.about": "حول التطبيق",
    "settings.offline": "يعمل بالكامل دون إنترنت. لا يُرسل أي شيء إلى أي مكان، وكل شيء يبقى على هذا الجهاز.",
    "settings.version": "الإصدار {v}",

    "error.load": "تعذّر تحميل بيانات التطبيق.",
  },
};

let current = "en";

export function setLang(lang) { current = STRINGS[lang] ? lang : "en"; return current; }
export function getLang() { return current; }
export function dir(lang = current) { return lang === "ar" ? "rtl" : "ltr"; }

export function t(key, params = {}, lang = current) {
  const str = STRINGS[lang]?.[key] ?? STRINGS.en[key] ?? key;
  return str.replace(/\{(\w+)\}/g, (_, k) => (k in params ? String(params[k]) : `{${k}}`));
}
