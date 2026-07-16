// Paste this whole file into DevTools Console on an Upwork freelancer's
// profile page (refresh the page first so it starts on Work History page 1).
// Before running: allow pop-ups for upwork.com (chrome://settings/content/popups),
// since this opens each project's full job post in a real tab to fill in any
// data missing from the popup (e.g. a separate "Deliverables" section).
// Downloads one JSON file named after the freelancer with all their
// completed, non-private projects: title, description, budget, cost, duration.

function norm(t) { return t.replace(/\s+/g, ' ').trim(); }

async function expandAllVisible() {
  let guard = 0;
  while (guard++ < 60) {
    const btn = Array.from(document.querySelectorAll('button, a')).find(el =>
      /^(view more|show more|see more|load more|more)$/i.test(el.textContent.trim()) && el.offsetParent !== null
    );
    if (!btn) break;
    btn.click();
    await new Promise(r => setTimeout(r, 500));
  }
}

async function clickNextPage() {
  const btn = document.querySelector('button[data-ev-label="pagination_next_page"]');
  if (!btn || btn.disabled) return false;
  btn.click();
  await new Promise(r => setTimeout(r, 1200));
  return true;
}

function closeModal() {
  const closeBtn = Array.from(document.querySelectorAll('button')).find(b =>
    norm(b.textContent).toLowerCase() === 'close' && b.offsetParent !== null
  );
  if (closeBtn) { closeBtn.click(); return; }
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
}

function extractModalExtra() {
  const heading = Array.from(document.querySelectorAll('*')).find(el =>
    el.children.length === 0 && norm(el.textContent) === 'Job description'
  );
  if (!heading) return { description: '', original_budget: '' };
  let container = heading;
  for (let i = 0; i < 6 && container.parentElement; i++) container = container.parentElement;
  const text = norm(container.innerText || '');

  const budgetM = text.match(/\$[\d,]+\.\d{2}\s+Budget/i);
  const original_budget = budgetM ? budgetM[0].replace(/\s+Budget/i, '').trim() : '';

  const idx = text.indexOf('Job description');
  let description = '';
  if (idx !== -1) {
    const after = text.slice(idx + 'Job description'.length);
    const markers = ['About the client', 'View entire job post', 'Fixed price job', 'Hourly job'];
    let end = after.length;
    for (const m of markers) {
      const i = after.indexOf(m);
      if (i !== -1) end = Math.min(end, i);
    }
    description = after.slice(0, end).trim();
    description = description.replace(/\s+less\s*$/i, '').trim();
  }
  return { description, original_budget };
}

async function fetchFullJobPost(url) {
  if (!url) return null;
  let win;
  try {
    win = window.open(url, '_blank');
  } catch (e) {
    return null;
  }
  if (!win) {
    console.warn('popup blocked -- allow pop-ups for upwork.com to enable full-page fallback');
    return null;
  }

  let arr = null;
  for (let attempt = 0; attempt < 10; attempt++) {
    await new Promise(r => setTimeout(r, 1000));
    try {
      const script = win.document.getElementById('__NUXT_DATA__');
      if (script && script.textContent && script.textContent.length > 100) {
        arr = JSON.parse(script.textContent);
        break;
      }
    } catch (e) {
      // still loading / challenge in progress
    }
  }
  try { win.close(); } catch (e) {}
  if (!arr) return null;

  const job = arr.find(x => x && typeof x === 'object' && !Array.isArray(x) && 'budget' in x && 'description' in x);
  if (!job) return null;

  const resolve = (key) => {
    const v = job[key];
    return typeof v === 'number' ? arr[v] : v;
  };

  const description = resolve('description') || '';
  let deliverables = '';
  const delivVal = resolve('deliverables');
  if (Array.isArray(delivVal)) {
    deliverables = delivVal.map(i => (typeof i === 'number' ? arr[i] : i)).filter(Boolean).join(' ');
  } else if (typeof delivVal === 'string') {
    deliverables = delivVal;
  }

  const budgetObj = resolve('budget');
  let original_budget = '';
  if (budgetObj && typeof budgetObj === 'object') {
    const amount = typeof budgetObj.amount === 'number' ? arr[budgetObj.amount] : budgetObj.amount;
    const currency = typeof budgetObj.currencyCode === 'number' ? arr[budgetObj.currencyCode] : budgetObj.currencyCode;
    if (typeof amount === 'number') original_budget = `${amount} ${currency || ''}`.trim();
  }

  let fullDescription = description;
  if (deliverables) fullDescription += '\n\nDeliverables\n' + deliverables;

  return { description: fullDescription, original_budget };
}

async function processPageItems() {
  const results = [];
  const items = Array.from(document.querySelectorAll('div.assignments-item'));
  for (const item of items) {
    const titleLink = item.querySelector('a.up-n-link');
    const title = titleLink ? norm(titleLink.textContent) : '';
    if (!title) continue;

    const rowText = norm(item.innerText);
    const dateM = rowText.match(/([A-Za-z]{3,9}\.? \d{1,2}, \d{4})\s*-\s*(Present|[A-Za-z]{3,9}\.? \d{1,2}, \d{4})/);
    if (!dateM || dateM[2] === 'Present') continue; // skip in-progress

    const duration = `${dateM[1]} - ${dateM[2]}`;
    const grid = item.querySelector('div.air3-grid-container.text-light-on-inverse');
    let cost = '';
    if (grid) {
      const strong = grid.querySelector('strong');
      if (strong) {
        const m = strong.textContent.match(/\$[\d,]+\.\d{2}/);
        cost = m ? m[0] : '';
      }
    }

    let extra = { description: '', original_budget: '' };
    let jobUrl = null;
    try {
      titleLink.click();
      await new Promise(r => setTimeout(r, 1200));
      await expandAllVisible();
      extra = extractModalExtra();
      const viewLink = Array.from(document.querySelectorAll('a')).find(a => /view entire job post/i.test(a.textContent));
      if (viewLink && viewLink.href) jobUrl = viewLink.href;
    } catch (e) {
      console.warn('modal extract failed for', title, e);
    } finally {
      closeModal();
      await new Promise(r => setTimeout(r, 700));
    }

    if (extra.description.startsWith('This job is private')) {
      console.log(`skipped (private): ${title}`);
      continue; // skip private jobs
    }

    if (jobUrl) {
      console.log('checking full job post for:', title);
      const full = await fetchFullJobPost(jobUrl);
      if (full) {
        if (full.description) extra.description = full.description;
        if (full.original_budget) extra.original_budget = full.original_budget;
      }
    }

    results.push({
      project_title: title,
      project_description: extra.description,
      original_budget: extra.original_budget,
      cost,
      duration,
    });
    console.log(`done: ${title} | cost=${cost} | budget=${extra.original_budget}`);
  }
  return results;
}

function downloadJSON(filename, obj) {
  const blob = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

(async () => {
  const freelancerName = norm(document.title).split(' - ')[0];
  let allProjects = [];
  let page = 1;
  while (true) {
    await expandAllVisible();
    const pageResults = await processPageItems();
    allProjects.push(...pageResults);
    console.log(`Page ${page} done. Total completed non-private projects so far: ${allProjects.length}`);
    if (!(await clickNextPage())) break;
    page++;
  }

  const seen = new Set();
  const deduped = allProjects.filter(p => {
    const key = p.project_title + '|' + p.duration;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  const record = { freelancer_name: freelancerName, projects: deduped };
  const slug = freelancerName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
  downloadJSON(`${slug}-data.json`, record);
  console.log(`DONE. ${deduped.length} completed non-private projects. File downloaded: ${slug}-data.json`);
})();
