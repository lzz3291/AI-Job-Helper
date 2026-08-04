// popup.js - uses chrome.scripting.executeScript to inject extraction directly
let extractedJobs = [];

const btnExtract = document.getElementById("btn-extract");
const btnSend = document.getElementById("btn-send");
const statusEl = document.getElementById("status");
const countEl = document.getElementById("count");

(async () => {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const url = tab.url || "";
    if (url.includes("zhipin.com")) statusEl.textContent = "BOSS\u76f4\u8058 - \u70b9\u51fb\u63d0\u53d6\u5c97\u4f4d";
    else if (url.includes("51job.com")) statusEl.textContent = "\u524d\u7a0b\u65e0\u5fe7 - \u70b9\u51fb\u63d0\u53d6\u5c97\u4f4d";
    else if (url.includes("liepin.com")) statusEl.textContent = "\u730e\u8058 - \u70b9\u51fb\u63d0\u53d6\u5c97\u4f4d";
    else statusEl.textContent = "\u5f53\u524d\u9875\u9762\u6682\u4e0d\u652f\u6301\u63d0\u53d6";
  } catch(e) { statusEl.textContent = "Ready"; }
})();

btnExtract.addEventListener("click", async () => {
  statusEl.textContent = "\u6b63\u5728\u63d0\u53d6...";
  countEl.textContent = "...";
  btnExtract.disabled = true;
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const url = tab.url || "";
    let site = null;
    if (url.includes("zhipin.com")) site = "zhipin";
    else if (url.includes("51job.com")) site = "51job";
    else if (url.includes("liepin.com")) site = "liepin";
    if (!site) { statusEl.textContent = "\u5f53\u524d\u9875\u9762\u6682\u4e0d\u652f\u6301\u63d0\u53d6"; countEl.textContent = "-"; btnExtract.disabled = false; return; }
    const results = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: extractJobs, args: [site] });
    const data = results[0].result;
    if (data.error) { statusEl.textContent = data.error; countEl.textContent = "0"; extractedJobs = []; }
    else if (data.jobs && data.jobs.length > 0) { extractedJobs = data.jobs; countEl.textContent = String(data.jobs.length); statusEl.textContent = "\u5df2\u63d0\u53d6 " + data.jobs.length + " \u4e2a\u5c97\u4f4d (" + data.source + ")"; }
    else { countEl.textContent = "0"; statusEl.textContent = "\u672a\u627e\u5230\u5c97\u4f4d\uff0c\u8bf7\u786e\u8ba4\u5f53\u524d\u5728\u641c\u7d22\u7ed3\u679c\u5217\u8868\u9875"; extractedJobs = []; }
  } catch (e) { statusEl.textContent = "\u63d0\u53d6\u5931\u8d25: " + e.message; countEl.textContent = "-"; extractedJobs = []; }
  btnExtract.disabled = false;
});

btnSend.addEventListener("click", async () => {
  if (!extractedJobs.length) { statusEl.textContent = "\u8bf7\u5148\u63d0\u53d6\u5c97\u4f4d\u518d\u53d1\u9001"; return; }
  statusEl.textContent = "\u53d1\u9001\u4e2d...";
  try {
    const resp = await fetch("http://127.0.0.1:5000/api/ingest", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ jobs: extractedJobs }) });
    if (!resp.ok) throw new Error("HTTP " + resp.status);
    const data = await resp.json();
    statusEl.textContent = "\u5df2\u53d1\u9001: " + data.ingested + " \u4e2a\u5c97\u4f4d"; extractedJobs = []; countEl.textContent = "-";
  } catch (e) { statusEl.textContent = "\u53d1\u9001\u5931\u8d25\uff0c\u8bf7\u786e\u8ba4app.py\u6b63\u5728\u8fd0\u884c"; }
});

// ============================================================
function extractJobs(site) {
  const configs = {
    zhipin: {
      source: "Boss",
      linkPatterns: ["/job_detail/", "job_detail"],
      cardSelectors: [".job-card-wrapper", ".job-list-item", '[class*="job-card"]', ".job-primary", 'li[class*="job"]'],
      title: [".job-name", ".job-title", ".name", "h3", '[class*="job-name"]', '[class*="job-title"]'],
      company: [".company-name", ".company-text", '[class*="company-name"]'],
      location: [".job-area", ".area"],
      salary: [".salary", ".red", '[class*="salary"]', ".badge"]
    },
    "51job": {
      source: "51Job",
      linkPatterns: ["jobs.51job.com"],
      // Main result container candidates
      rootSelectors: ["#resultList", ".j_joblist", ".joblist", '[class*="result"]', '[id*="result"]', '[class*="list"]', '[id*="list"]'],
      // Card selectors for direct children of the result container
      cardSelectors: [".joblist-item", ".job-item", ".el", "div.e1, div.e2, div.e3, div.e4, div.e5, div.e6, div.e7, div.e8, div.e9", '[class*="joblist"] > div:not([class*="more"])'],
      title: [".jname", ".job_name", ".job-name", ".t", "a"],
      company: [".cname", ".company_name", ".company-name"],
      location: [".area", ".location", ".d"],
      salary: [".sal", ".salary"],
      // Minimum field score to be considered a real job (title=2, company=2, salary=2, location=1, max=7)
      minScore: 4,
      // Cards containing these texts are ads
      excludeText: ["\u5e7f\u544a", "\u63a8\u5e7f", "\u8d5e\u52a9", "\u7cbe\u9009\u4f01\u4e1a", "\u5408\u4f5c\u4f01\u4e1a", "\u63a8\u8350", "\u70ed\u95e8"]
    },
    liepin: {
      source: "Liepin",
      linkPatterns: ["/job/", "jobdetail", "/ljob/"],
      cardSelectors: [".job-list-item", ".job-card", '[class*="job-list"] > div', '[class*="job-list"] > li'],
      title: [".job-name", ".job-title", ".position", ".ellipsis-1", "h3", "a"],
      company: [".company-name", ".company_name", ".company", '[class*="company-name"]'],
      location: [".job-dq-box span", ".area", ".location", ".dq-box"],
      salary: [".job-salary", ".salary", '[class*="salary"]']
    }
  };

  const cfg = configs[site];
  if (!cfg) return { jobs: [], source: "", error: "\u4e0d\u652f\u6301\u7684\u7ad9\u70b9" };

  function absUrl(u) { if (!u) return ""; if (u.startsWith("http")) return u; if (u.startsWith("//")) return location.protocol + u; if (u.startsWith("/")) return location.origin + u; return location.origin + "/" + u.replace(/^\.\//, ""); }
  function matchLink(h) { return cfg.linkPatterns.some(function(p) { return h.indexOf(p) !== -1; }); }
  function clean(t) { return (t || "").replace(/\s+/g, " ").trim(); }

  function getText(el, selectors) {
    for (var i = 0; i < selectors.length; i++) {
      try { var f = el.querySelector(selectors[i]); if (f && f.textContent && f.textContent.trim()) return clean(f.textContent); } catch(e) {}
    }
    return "";
  }

  function scoreCard(card) {
    // Score: title=2, company=2, salary=2, location=1 => max 7
    var score = 0;
    var t = getText(card, cfg.title), c = getText(card, cfg.company), s = getText(card, cfg.salary), l = getText(card, cfg.location);
    if (t && t.length >= 2) score += 2;
    if (c && c.length >= 2) score += 2;
    if (s && s.length >= 2) score += 2;
    if (l && l.length >= 2) score += 1;
    return score;
  }

  function hasExcludeText(el) {
    if (!cfg.excludeText) return false;
    var txt = (el.textContent || "").toLowerCase();
    for (var ei = 0; ei < cfg.excludeText.length; ei++) { if (txt.indexOf(cfg.excludeText[ei].toLowerCase()) !== -1) return true; }
    return false;
  }

  function findCard(anchor) {
    var el = anchor;
    for (var d = 0; d < 6; d++) {
      if (!el || !el.parentElement) break;
      el = el.parentElement;
      if (el.children && el.children.length >= 2 && (el.textContent || "").length > 30) { var tag = el.tagName.toLowerCase(); if (tag === "li" || tag === "div" || tag === "article" || tag === "section") return el; }
    }
    return anchor.closest("li, div[class], article, section") || anchor.parentElement;
  }

  // ---- Root container detection (for 51job) ----
  var root = document;
  if (cfg.rootSelectors && cfg.rootSelectors.length > 0) {
    var bestRoot = null, bestCount = 0;
    // Try each selector, pick the one containing the most job-like links
    for (var ri = 0; ri < cfg.rootSelectors.length; ri++) {
      try {
        var candidates = document.querySelectorAll(cfg.rootSelectors[ri]);
        for (var ci = 0; ci < candidates.length; ci++) {
          var c = candidates[ci];
          // Count job-like links inside
          var links = c.querySelectorAll("a");
          var jobLinkCount = 0;
          for (var li = 0; li < links.length; li++) { if (matchLink(links[li].href || links[li].getAttribute("href") || "")) jobLinkCount++; }
          if (jobLinkCount > bestCount && jobLinkCount >= 3) { bestCount = jobLinkCount; bestRoot = c; }
        }
      } catch(e) {}
    }
    // Fallback: find the largest center-area container with job links
    if (!bestRoot) {
      var allDivs = document.querySelectorAll("div, section, ul");
      for (var di = 0; di < allDivs.length; di++) {
        var d = allDivs[di];
        var rect = d.getBoundingClientRect();
        // Only consider visible, reasonably wide containers in the main area
        if (rect.width < 400 || rect.height < 200) continue;
        var dlinks = d.querySelectorAll("a");
        var dcount = 0;
        for (var dl = 0; dl < dlinks.length; dl++) { if (matchLink(dlinks[dl].href || dlinks[dl].getAttribute("href") || "")) dcount++; }
        if (dcount > bestCount && dcount >= 5) { bestCount = dcount; bestRoot = d; }
      }
    }
    if (bestRoot) root = bestRoot;
  }

  // ---- Extraction ----
  const jobs = [], seen = new Set();

  // Always try card-selector approach first for sites with minScore
  if (cfg.cardSelectors && cfg.cardSelectors.length > 0) {
    try {
      var cards = root.querySelectorAll(cfg.cardSelectors.join(", "));
      for (var j = 0; j < cards.length; j++) {
        var card = cards[j];
        if (hasExcludeText(card)) continue;
        var linkA = card.querySelector("a");
        if (!linkA) continue;
        var h = linkA.href || linkA.getAttribute("href") || "";
        if (!matchLink(h)) continue;
        var title = getText(card, cfg.title), company = getText(card, cfg.company);
        var loc = getText(card, cfg.location), salary = getText(card, cfg.salary);
        var link = absUrl(h);
        if (!title || !link) continue;

        // Apply scoring if configured
        if (cfg.minScore) {
          var sc = scoreCard(card);
          if (sc < cfg.minScore) continue;
        }

        if (seen.has(link)) continue;
        seen.add(link);
        jobs.push({ title: title, link: link, company: company, location: loc, salary: salary, description: "", source: cfg.source });
      }
    } catch(e) {}
  }

  // URL pattern fallback (only if no minScore or no jobs found yet)
  if (jobs.length === 0 || !cfg.minScore) {
    var allLinks = root.querySelectorAll("a");
    for (var i = 0; i < allLinks.length; i++) {
      var a = allLinks[i];
      var href = a.href || a.getAttribute("href") || "";
      if (!matchLink(href)) continue;
      var cardEl = findCard(a);
      if (!cardEl) continue;
      if (root !== document && !root.contains(cardEl)) continue;
      if (hasExcludeText(cardEl)) continue;
      var t2 = getText(cardEl, cfg.title), co2 = getText(cardEl, cfg.company);
      var lo2 = getText(cardEl, cfg.location), sa2 = getText(cardEl, cfg.salary);
      var li2 = absUrl(href);
      if (!t2 || !li2) continue;

      if (cfg.minScore) {
        var sc2 = scoreCard(cardEl);
        if (sc2 < cfg.minScore) continue;
      }

      if (seen.has(li2)) continue;
      seen.add(li2);
      jobs.push({ title: t2, link: li2, company: co2, location: lo2, salary: sa2, description: "", source: cfg.source });
    }
  }

  if (jobs.length === 0) return { jobs: [], source: cfg.source, error: "\u672a\u627e\u5230\u5c97\u4f4d\uff0c\u8bf7\u786e\u8ba4\u5f53\u524d\u5728\u641c\u7d22\u7ed3\u679c\u5217\u8868\u9875" };
  return { jobs: jobs, source: cfg.source, error: null };
}