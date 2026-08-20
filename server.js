// ============================================================
// সেরাদাম — Backend Server
// ============================================================
// এই সার্ভার সবসময় চালু থাকে না ভাবার দরকার নেই — Render-এর free plan
// নিজে থেকেই কিছুক্ষণ কেউ ব্যবহার না করলে "ঘুমিয়ে" যায় এবং পরের রিকোয়েস্টে
// আবার জেগে ওঠে (৩০-৬০ সেকেন্ড লাগতে পারে জাগতে) — এটাই আমরা চেয়েছিলাম:
// বাটনে চাপ দিলে তখনই কাজ শুরু হবে, বাকি সময় resource খরচ হবে না।
// ============================================================

const express = require("express");
const cors = require("cors");
const puppeteer = require("puppeteer-core");
const chromium = require("@sparticuz/chromium");
const { CATEGORIES } = require("./categories");
const { scrapeCategory } = require("./scraper");

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 3000;

// ---------- In-memory job + result cache ----------
// ⚠️ সীমাবদ্ধতা: সার্ভার রিস্টার্ট (redeploy/sleep-wake নয়, কোড redeploy) হলে
// এই cache মুছে যায়। এটা কোনো সমস্যা না কারণ frontend নিজেও localStorage-এ
// শেষ ফলাফল রাখে — সার্ভার রিস্টার্ট হলেও ইউজার আগের ফলাফল দেখতে পারবেন,
// শুধু নতুন স্ক্যান আবার শুরু থেকে করতে হবে।
const jobs = new Map(); // jobId -> { status, progress, partialDeals, deals, message }
let lastCompletedResult = null; // { deals, scannedAt }

function makeJobId() {
  return `job_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

async function runScanJob(jobId) {
  const job = jobs.get(jobId);
  let browser;

  try {
    browser = await puppeteer.launch({
      args: chromium.args,
      defaultViewport: chromium.defaultViewport,
      executablePath: await chromium.executablePath(),
      headless: chromium.headless,
    });

    for (let i = 0; i < CATEGORIES.length; i++) {
      const category = CATEGORIES[i];
      job.progress.currentCategory = category.id;

      const result = await scrapeCategory(browser, category);
      job.progress.done = i + 1;

      if (result.products && result.products.length) {
        job.partialDeals.push(...result.products);
      }
    }

    job.status = "done";
    job.deals = job.partialDeals;
    lastCompletedResult = { deals: job.deals, scannedAt: Date.now() };
  } catch (err) {
    job.status = "error";
    job.message = "স্ক্যান চলাকালীন একটা সমস্যা হয়েছে: " + err.message;
  } finally {
    if (browser) await browser.close().catch(() => {});
    // ১৫ মিনিট পর job মেমরি থেকে সরিয়ে দেওয়া হবে
    setTimeout(() => jobs.delete(jobId), 15 * 60 * 1000);
  }
}

// ---------- Routes ----------

app.get("/", (req, res) => {
  res.json({ ok: true, service: "seradaam-backend", categories: CATEGORIES.length });
});

// শুরু করো নতুন স্ক্যান
app.post("/scan", (req, res) => {
  const jobId = makeJobId();
  jobs.set(jobId, {
    status: "running",
    progress: { done: 0, total: CATEGORIES.length, currentCategory: null },
    partialDeals: [],
    deals: null,
    message: null,
  });

  runScanJob(jobId); // fire and forget — ফলাফল পোল করে জানা যাবে

  res.json({ jobId });
});

// স্ক্যানের অগ্রগতি দেখো
app.get("/scan/:jobId", (req, res) => {
  const job = jobs.get(req.params.jobId);
  if (!job) return res.status(404).json({ status: "error", message: "job পাওয়া যায়নি বা মেয়াদ শেষ" });
  res.json(job);
});

// সবচেয়ে সাম্প্রতিক সফল ফলাফল (backend restart হলেও শেষ ফলাফল ফেরত দেয়, যদি এখনো মেমরিতে থাকে)
app.get("/latest", (req, res) => {
  if (!lastCompletedResult) return res.status(404).json({ message: "এখনো কোনো সফল স্ক্যান নেই" });
  res.json(lastCompletedResult);
});

app.listen(PORT, () => {
  console.log(`সেরাদাম backend চালু হয়েছে, পোর্ট ${PORT}`);
});
