// ============================================================
// scraper.js
// ============================================================
// ⚠️ এই ফাইলের CSS selector গুলো Daraz.com.bd-এর সাধারণভাবে ব্যবহৃত
// class-name pattern (product-card ইত্যাদি) অনুমান করে লেখা — আমি
// (Claude) সরাসরি সাইট রেন্ডার করে দেখে এগুলো verify করতে পারিনি, কারণ
// এই sandbox environment থেকে daraz.com.bd এ নেটওয়ার্ক এক্সেস নেই।
//
// Daraz React/Vue দিয়ে বানানো, মানে পেজ লোড হওয়ার পর JavaScript প্রোডাক্ট
// বসায়। তাই আমরা Puppeteer (আসল ব্রাউজার) দিয়ে পেজ খুলে, প্রোডাক্ট গ্রিড
// লোড হওয়া পর্যন্ত অপেক্ষা করে, তারপর ডেটা বের করি।
//
// ডিপ্লয়ের পর প্রথম স্ক্যানে যদি কোনো ক্যাটাগরি থেকে ০টা প্রোডাক্ট আসে:
//   -> /tmp/debug-<categoryId>.png আর .html ফাইলে দেখতে পারবেন আসল পেজ
//      কেমন লোড হয়েছে, এবং selector গুলো ঠিক করতে হবে।
// ============================================================

const SELECTOR_CANDIDATES = {
  // প্রোডাক্ট কার্ডের container — একাধিক সম্ভাব্য selector try করা হবে
  card: [
    '[data-qa-locator="product-item"]',
    '.gridItem--Yd0sa',
    '.Bm3ON',
    '.c2prKC',
  ],
  name: ['.RfADt', 'a[title]', '.title--wFj93'],
  price: ['.ooOxS', '.aBrP0', '.currPrice--RD4H1'],
  originalPrice: ['.WNoq3', '.origPrice--AwyF5', 'del'],
  rating: ['.rating--YMHXd', '.rating'],
  image: ['img.jBigger', 'img'],
  link: ['a'],
};

async function findFirstMatching(page, selectors) {
  for (const sel of selectors) {
    const count = await page.$$eval(sel, (els) => els.length).catch(() => 0);
    if (count > 0) return sel;
  }
  return null;
}

function parsePrice(text) {
  if (!text) return null;
  const digits = text.replace(/[^\d.]/g, "");
  const value = parseFloat(digits);
  return isNaN(value) ? null : value;
}

async function scrapeCategory(browser, category, { timeoutMs = 45000 } = {}) {
  const page = await browser.newPage();
  await page.setUserAgent(
    "Mozilla/5.0 (Linux; Android 12; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36"
  );
  await page.setViewport({ width: 390, height: 844 });

  try {
    await page.goto(category.url, { waitUntil: "networkidle2", timeout: timeoutMs });

    const cardSelector = await findFirstMatching(page, SELECTOR_CANDIDATES.card);
    if (!cardSelector) {
      await saveDebugArtifacts(page, category.id);
      return { categoryId: category.id, products: [], warning: "no-card-selector-matched" };
    }

    await page.waitForSelector(cardSelector, { timeout: 8000 }).catch(() => {});

    const raw = await page.evaluate(
      (sel, cfg) => {
        const pick = (root, selectors) => {
          for (const s of selectors) {
            const node = root.querySelector(s);
            if (node) return node;
          }
          return null;
        };

        return Array.from(document.querySelectorAll(sel)).map((card) => {
          const nameNode = pick(card, cfg.name);
          const priceNode = pick(card, cfg.price);
          const origNode = pick(card, cfg.originalPrice);
          const ratingNode = pick(card, cfg.rating);
          const imgNode = pick(card, cfg.image);
          const linkNode = pick(card, cfg.link);

          return {
            name: nameNode ? (nameNode.getAttribute("title") || nameNode.textContent || "").trim() : null,
            priceText: priceNode ? priceNode.textContent.trim() : null,
            originalPriceText: origNode ? origNode.textContent.trim() : null,
            rating: ratingNode ? ratingNode.textContent.trim() : null,
            imageUrl: imgNode ? imgNode.getAttribute("src") || imgNode.getAttribute("data-src") : null,
            productUrl: linkNode ? linkNode.getAttribute("href") : null,
          };
        });
      },
      cardSelector,
      SELECTOR_CANDIDATES
    );

    const products = raw
      .map((item) => {
        const price = parsePrice(item.priceText);
        const originalPrice = parsePrice(item.originalPriceText);
        if (!item.name || price === null) return null;

        let discountPercent = null;
        if (originalPrice && originalPrice > price) {
          discountPercent = Math.round(((originalPrice - price) / originalPrice) * 100);
        }

        let productUrl = item.productUrl;
        if (productUrl && productUrl.startsWith("//")) productUrl = "https:" + productUrl;
        if (productUrl && productUrl.startsWith("/")) productUrl = "https://www.daraz.com.bd" + productUrl;

        return {
          categoryId: category.id,
          name: item.name,
          price,
          originalPrice: originalPrice || null,
          discountPercent,
          rating: item.rating,
          imageUrl: item.imageUrl,
          productUrl,
          checkedAt: Date.now(),
        };
      })
      .filter(Boolean)
      // সবচেয়ে বেশি ছাড় আগে — Daraz-এর নিজস্ব sort ভুল হলেও এখানে ঠিক হয়ে যায়
      .sort((a, b) => (b.discountPercent || 0) - (a.discountPercent || 0))
      .slice(0, 20);

    if (products.length === 0) {
      await saveDebugArtifacts(page, category.id);
    }

    return { categoryId: category.id, products };
  } catch (err) {
    await saveDebugArtifacts(page, category.id).catch(() => {});
    return { categoryId: category.id, products: [], error: err.message };
  } finally {
    await page.close();
  }
}

async function saveDebugArtifacts(page, categoryId) {
  try {
    await page.screenshot({ path: `/tmp/debug-${categoryId}.png`, fullPage: false });
    const html = await page.content();
    require("fs").writeFileSync(`/tmp/debug-${categoryId}.html`, html);
  } catch {
    /* best-effort only */
  }
}

module.exports = { scrapeCategory };
