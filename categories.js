// ============================================================
// ⚠️ গুরুত্বপূর্ণ সতর্কতা
// ============================================================
// এই URL গুলো Daraz.com.bd-এর সাধারণভাবে পরিচিত ক্যাটাগরি path-এর উপর
// ভিত্তি করে বানানো হয়েছে। আমি (Claude) এই sandbox environment থেকে
// daraz.com.bd সরাসরি ব্রাউজ করে প্রতিটা URL/sort-parameter হাতে-কলমে
// verify করতে পারিনি (নেটওয়ার্ক এক্সেস সীমাবদ্ধ)।
//
// তাই deploy করার পর প্রথম কাজ হবে:
//   1. প্রতিটা url ফোনে/ব্রাউজারে খুলে দেখা page load হচ্ছে কিনা
//   2. "sortField=discount" প্যারামিটারটা আসলে ছাড়-ভিত্তিক sort করছে কিনা
//      (না করলে scraper.js নিজে থেকেই discount% হিসেব করে re-sort করবে,
//      তাই এই প্যারামিটার ভুল হলেও অ্যাপ ভেঙে পড়বে না — শুধু কম নিখুঁত হবে)
//   3. কোনো ক্যাটাগরি ভুল/পুরনো হলে url টা বদলে দেওয়া
//
// প্রতিটা প্রোডাক্টের discount% আমরা নিজেরাই (currentPrice vs originalPrice
// থেকে) হিসেব করে সাজাই — তাই Daraz-এর sort ঠিকঠাক কাজ না করলেও
// ফলাফলের মান খুব একটা খারাপ হবে না।
// ============================================================

const CATEGORIES = [
  { id: "phones-tablets", label: "মোবাইল ও ট্যাব", url: "https://www.daraz.com.bd/phones-tablets/?sortField=discount" },
  { id: "mobile-accessories", label: "মোবাইল এক্সেসরিজ", url: "https://www.daraz.com.bd/mobile-accessories/?sortField=discount" },
  { id: "computer-accessories", label: "কম্পিউটার", url: "https://www.daraz.com.bd/computers-laptops/?sortField=discount" },
  { id: "electronics", label: "ইলেকট্রনিক্স", url: "https://www.daraz.com.bd/electronic-accessories/?sortField=discount" },
  { id: "tv-home-appliances", label: "হোম অ্যাপ্লায়েন্স", url: "https://www.daraz.com.bd/home-appliances/?sortField=discount" },
  { id: "home-living", label: "হোম অ্যান্ড লিভিং", url: "https://www.daraz.com.bd/home-living/?sortField=discount" },
  { id: "health-beauty", label: "হেলথ ও বিউটি", url: "https://www.daraz.com.bd/health-beauty/?sortField=discount" },
  { id: "kitchen", label: "কিচেন", url: "https://www.daraz.com.bd/kitchen-dining/?sortField=discount" },
  { id: "womens-fashion", label: "উইমেন্স ফ্যাশন", url: "https://www.daraz.com.bd/womens-fashion/?sortField=discount" },
  { id: "mens-fashion", label: "মেন্স ফ্যাশন", url: "https://www.daraz.com.bd/mens-fashion/?sortField=discount" },
  { id: "watches-bags-jewellery", label: "ওয়াচ ও ব্যাগ", url: "https://www.daraz.com.bd/watches/?sortField=discount" },
  { id: "babies-toys", label: "বেবি ও টয়েজ", url: "https://www.daraz.com.bd/toys-kids-babies/?sortField=discount" },
  { id: "sports-outdoor", label: "স্পোর্টস", url: "https://www.daraz.com.bd/sports-outdoors/?sortField=discount" },
  { id: "groceries", label: "গ্রোসারি", url: "https://www.daraz.com.bd/groceries/?sortField=discount" },
];

module.exports = { CATEGORIES };
