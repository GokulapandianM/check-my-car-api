// Handlebars source for the generated PDF report. View logic (tone
// classification, label text, number formatting, photo URL resolution,
// per-section summaries) is all precomputed in ReportsService before
// compiling — this template is pure presentation, no helpers registered
// beyond the Handlebars built-ins.
//
// Page structure (A4, Puppeteer):
//   1. Cover — title, the car's full front photo, headline numbers
//   2. Vehicle details, overall rating and recommendation
//   3. Inspection summary — one card per section with its score
//   4. Issues found — one large photo card per flagged item (if any)
//   5. Detailed checklist — every item, flowing across pages
//   6. Thank-you / disclaimer page
// Major parts start on a fresh page (`.page-break`); inside them cards use
// `break-inside:avoid` so nothing splits mid-card.
//
// Every number shown comes from this inspection — no marketing figures.
export const INSPECTION_REPORT_TEMPLATE = `
<!doctype html>
<html>
<head>
<meta charset="utf-8">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@500;700;800&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>
  :root{
    --red:#E8333A; --red-dark:#C9282F; --red-soft:#FDECEC;
    --ink:#111827; --muted:#6B7280; --card:#F8F9FA; --line:#E5E7EB;
    --good-bg:#DCFCE7; --good-fg:#15803D;
    --fair-bg:#FEF3C7; --fair-fg:#B45309;
    --poor-bg:#FEE2E2; --poor-fg:#B91C1C;
  }
  *{box-sizing:border-box}
  body{margin:0;font-family:'Inter',system-ui,sans-serif;color:var(--ink);font-size:13px;line-height:1.5}
  h1,h2,h3{font-family:'DM Sans',system-ui,sans-serif;margin:0;letter-spacing:-.01em}
  .page-break{break-before:page}
  .avoid{break-inside:avoid}

  /* Brand + decorative chevrons */
  .brand{display:inline-flex;align-items:baseline;gap:4px;font-family:'DM Sans',sans-serif;font-weight:800;font-size:20px}
  .brand .dot{width:7px;height:7px;border-radius:50%;background:var(--red);display:inline-block}
  .chev{display:inline-block;vertical-align:middle}
  .page-title{display:flex;align-items:center;justify-content:center;gap:14px;margin:4px 0 18px}
  .page-title h2{font-family:'DM Sans',sans-serif;font-weight:800;font-size:30px;color:var(--red);letter-spacing:-.02em}
  .page-sub{text-align:center;color:var(--muted);font-size:11.5px;margin:-10px auto 18px;max-width:560px}

  /* Badges / tones */
  .badge{display:inline-block;padding:4px 12px;border-radius:100px;font-size:11.5px;font-weight:700;white-space:nowrap}
  .badge.good{background:var(--good-bg);color:var(--good-fg)}
  .badge.fair{background:var(--fair-bg);color:var(--fair-fg)}
  .badge.poor{background:var(--poor-bg);color:var(--poor-fg)}
  .badge.neutral{background:var(--line);color:var(--muted)}
  .score-box{min-width:110px;text-align:center;border-radius:12px;padding:10px 12px;color:#fff;font-family:'DM Sans',sans-serif;font-weight:800;font-size:22px;line-height:1.1}
  .score-box small{display:block;font-family:'Inter',sans-serif;font-weight:600;font-size:9.5px;opacity:.9;letter-spacing:.04em}
  .score-box.good{background:var(--good-fg)}
  .score-box.fair{background:var(--fair-fg)}
  .score-box.poor{background:var(--poor-fg)}
  .score-box.neutral{background:#9CA3AF}

  /* ---------- 1. Cover ---------- */
  .cover{position:relative;height:1040px;display:flex;flex-direction:column}
  .cover-top{display:flex;justify-content:space-between;align-items:flex-start}
  .cover-meta{text-align:right;font-size:10.5px;color:var(--muted)}
  .cover-meta strong{display:block;color:var(--ink);font-size:11px;letter-spacing:.04em}
  .cover-title{margin:26px 0 18px}
  .cover-title .l1{font-family:'DM Sans',sans-serif;font-weight:800;font-size:50px;line-height:1;letter-spacing:-.03em}
  .cover-title .l2{font-family:'DM Sans',sans-serif;font-weight:800;font-size:46px;line-height:1.05;letter-spacing:-.03em;color:var(--red)}
  .cover-photo{position:relative;height:590px;border-radius:20px;overflow:hidden;background:linear-gradient(180deg,#F1F3F5,#E5E7EB)}
  .cover-photo img{width:100%;height:100%;object-fit:cover;display:block}
  .cover-photo .fallback{height:100%;display:flex;align-items:center;justify-content:center}
  .cover-photo .plate{position:absolute;left:16px;bottom:16px;background:rgba(17,24,39,.82);color:#fff;border-radius:10px;padding:8px 14px}
  .cover-photo .plate .t{font-family:'DM Sans',sans-serif;font-weight:800;font-size:19px;line-height:1.1}
  .cover-photo .plate .s{font-size:10.5px;opacity:.85;letter-spacing:.04em}
  .highlights{display:grid;grid-template-columns:repeat(3,1fr);gap:14px;margin-top:22px}
  .hl{display:flex;gap:10px;align-items:flex-start}
  .hl .ic{flex:none;width:38px;height:38px;border-radius:10px;background:var(--red-soft);display:flex;align-items:center;justify-content:center}
  .hl .k{color:var(--muted);font-size:10.5px}
  .hl .v{font-weight:700;font-size:13.5px;line-height:1.25}
  .cover-stats{margin-top:auto;border-top:3px solid var(--ink);padding-top:18px;display:grid;grid-template-columns:repeat(3,1fr);text-align:center}
  .cover-stats .n{font-family:'DM Sans',sans-serif;font-weight:800;font-size:34px;line-height:1}
  .cover-stats .n.good{color:var(--good-fg)} .cover-stats .n.fair{color:var(--fair-fg)} .cover-stats .n.poor{color:var(--poor-fg)} .cover-stats .n.neutral{color:var(--muted)}
  .cover-stats .l{color:var(--muted);font-size:11px;margin-top:6px}

  /* ---------- 2. Vehicle details ---------- */
  .details{border:2px solid var(--red);border-radius:14px;padding:6px 22px}
  .details .row{display:grid;grid-template-columns:210px 14px 1fr;padding:9px 0;border-bottom:1px solid var(--line);font-size:14px}
  .details .row:last-child{border-bottom:none}
  .details .k{font-weight:700}
  .details .v{font-weight:600;text-transform:uppercase}
  .rating-box{margin-top:16px;border:2px solid var(--red);border-radius:14px;padding:14px 22px;display:flex;align-items:center;justify-content:space-between;gap:16px}
  .rating-box .lbl{font-family:'DM Sans',sans-serif;font-weight:800;font-size:17px;line-height:1.2;text-transform:uppercase}
  .reco{margin-top:16px;border:2px solid var(--red);border-radius:14px;padding:14px 22px}
  .reco .lbl{font-family:'DM Sans',sans-serif;font-weight:800;font-size:15px;text-transform:uppercase;margin-bottom:6px}

  /* ---------- 3. Summary ---------- */
  .sum-card{display:flex;align-items:center;justify-content:space-between;gap:18px;background:var(--card);border:1px solid var(--line);border-left:5px solid var(--line);border-radius:12px;padding:12px 16px;margin-bottom:10px;break-inside:avoid}
  .sum-card.good{border-left-color:var(--good-fg)} .sum-card.fair{border-left-color:var(--fair-fg)} .sum-card.poor{border-left-color:var(--poor-fg)}
  .sum-card h3{font-size:16px;font-weight:800}
  .sum-card p{margin:3px 0 0;color:#374151;font-size:11.5px;font-weight:500}

  /* ---------- 4. Issues ---------- */
  .issue{border-radius:16px;overflow:hidden;border:1px solid var(--line);margin-bottom:16px;break-inside:avoid}
  .issue .ph{position:relative;height:330px;background:#111827}
  .issue .ph img{width:100%;height:100%;object-fit:cover;display:block}
  .issue .cap{position:absolute;left:0;right:0;top:0;padding:14px 16px 26px;background:linear-gradient(180deg,rgba(0,0,0,.65),rgba(0,0,0,0));color:#fff;font-family:'DM Sans',sans-serif;font-weight:800;font-size:19px;text-transform:uppercase;letter-spacing:.01em}
  .issue .body{padding:11px 16px;display:flex;justify-content:space-between;align-items:flex-start;gap:12px;background:#fff}
  .issue .body .t{font-weight:700;font-size:13.5px}
  .issue .body .n{color:var(--muted);font-size:11.5px;margin-top:2px}
  .issue.nophoto .body{border-left:5px solid var(--poor-fg)}

  /* ---------- 5. Detailed checklist ---------- */
  .block{margin-top:16px}
  .section-title{font-family:'DM Sans',sans-serif;font-size:16px;font-weight:800;margin:0 0 10px;padding-bottom:6px;border-bottom:2px solid var(--red);break-after:avoid;display:flex;justify-content:space-between;align-items:baseline}
  .section-title span{color:var(--muted);font-weight:600;font-size:11.5px;font-family:'Inter',sans-serif}
  .item-row{border:1px solid var(--line);border-radius:10px;padding:10px 13px;margin-bottom:8px;break-inside:avoid}
  .item-head{display:flex;justify-content:space-between;align-items:flex-start;gap:10px}
  .item-label{font-weight:600;font-size:12.5px}
  .item-guidance{color:var(--muted);font-size:10.5px;margin-top:1px}
  .item-note{margin-top:7px;font-size:11px;background:#fff;border:1px solid var(--line);border-radius:6px;padding:6px 9px}
  .photos{display:flex;gap:8px;margin-top:8px;flex-wrap:wrap}
  .photos img{width:150px;height:110px;object-fit:cover;border-radius:8px;border:1px solid var(--line)}
  .subitem-row{font-size:11px;margin-top:3px}
  .subitem-row .k{color:var(--muted)}

  /* ---------- 6. Thank you ---------- */
  .thanks{height:1000px;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center}
  .thanks h2{font-family:'DM Sans',sans-serif;font-weight:800;font-size:34px;color:var(--red)}
  .thanks p{max-width:520px;color:#374151;font-size:12.5px;margin:14px auto 0}
  .thanks .big-brand{margin-top:40px;font-family:'DM Sans',sans-serif;font-weight:800;font-size:40px;letter-spacing:-.02em}
  .thanks .big-brand .dot{width:14px;height:14px;border-radius:50%;background:var(--red);display:inline-block;margin-left:4px}
  .contact{margin-top:26px;background:var(--red);color:#fff;border-radius:12px;padding:12px 22px;display:flex;gap:26px;font-weight:600;font-size:12.5px}
  .disclaimer{margin-top:34px;color:var(--muted);font-size:10px;max-width:560px}
</style>
</head>
<body>

<!-- Decorative chevrons, reused by every page title -->
<svg width="0" height="0" style="position:absolute">
  <defs>
    <g id="chev-out"><path d="M2 2 L16 16 L2 30 M14 2 L28 16 L14 30 M26 2 L40 16 L26 30" fill="none" stroke="#E8333A" stroke-width="2.2" stroke-linejoin="round"/></g>
    <g id="chev-in"><path d="M40 2 L26 16 L40 30 M28 2 L14 16 L28 30 M16 2 L2 16 L16 30" fill="none" stroke="#E8333A" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/></g>
  </defs>
</svg>

<!-- ======================= 1. COVER ======================= -->
<section class="cover">
  <div class="cover-top">
    <div class="brand">Check My Car<span class="dot"></span></div>
    <div class="cover-meta">
      <strong>REPORT {{reportNumber}}</strong>
      Inspected {{inspectionDateFormatted}}
    </div>
  </div>

  <div class="cover-title">
    <div style="display:flex;align-items:center;gap:12px">
      <svg class="chev" width="42" height="32"><use href="#chev-out"/></svg>
      <div class="l1">{{coverTitleTop}}</div>
    </div>
    <div class="l2">Car Inspection Report</div>
  </div>

  <div class="cover-photo">
    {{#if coverPhotoUrl}}
      <img src="{{coverPhotoUrl}}" alt="{{vehicleTitle}}" />
    {{else}}
      <div class="fallback">
        <svg width="320" height="160" viewBox="0 0 260 130" xmlns="http://www.w3.org/2000/svg">
          <ellipse cx="130" cy="118" rx="112" ry="8" fill="#D1D5DB"/>
          <rect x="58" y="48" width="144" height="54" rx="16" fill="#9CA3AF"/>
          <rect x="86" y="22" width="88" height="36" rx="12" fill="#6B7280"/>
          <rect x="94" y="29" width="72" height="20" rx="6" fill="#CFE0F0"/>
          <rect x="96" y="78" width="40" height="16" rx="4" fill="#374151"/>
          <ellipse cx="78" cy="68" rx="11" ry="8" fill="#FDE68A"/>
          <ellipse cx="182" cy="68" rx="11" ry="8" fill="#FDE68A"/>
          <rect x="54" y="92" width="152" height="13" rx="6" fill="#1F2937"/>
          <circle cx="92" cy="106" r="16" fill="#111827"/><circle cx="92" cy="106" r="7" fill="#9CA3AF"/>
          <circle cx="168" cy="106" r="16" fill="#111827"/><circle cx="168" cy="106" r="7" fill="#9CA3AF"/>
        </svg>
      </div>
    {{/if}}
    <div class="plate">
      <div class="t">{{vehicleTitle}}</div>
      <div class="s">{{coverSubtitle}}</div>
    </div>
  </div>

  <div class="highlights">
    <div class="hl">
      <div class="ic"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#E8333A" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 11l3 3 8-8"/><path d="M20 12v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h9"/></svg></div>
      <div><div class="k">Thorough inspection with</div><div class="v">{{totalChecks}}-point checklist</div></div>
    </div>
    <div class="hl">
      <div class="ic"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#E8333A" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg></div>
      <div><div class="k">Inspected on-site by</div><div class="v">{{inspectorName}}</div></div>
    </div>
    <div class="hl">
      <div class="ic"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#E8333A" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h3l2-3h6l2 3h3v12H4z"/><circle cx="12" cy="13" r="3.5"/></svg></div>
      <div><div class="k">Photo evidence</div><div class="v">{{photoCount}} photos documented</div></div>
    </div>
  </div>

  <div class="cover-stats">
    <div><div class="n {{scoreTone}}">{{overallScoreDisplay}}<span style="font-size:16px;color:var(--muted)">/100</span></div><div class="l">Overall Score</div></div>
    <div><div class="n {{scoreTone}}">{{ratingLabel}}</div><div class="l">Condition Rating</div></div>
    <div><div class="n {{verdictTone}}" style="font-size:{{verdictFontSize}}px">{{verdictLabel}}</div><div class="l">Verdict</div></div>
  </div>
</section>

<!-- ======================= 2. VEHICLE DETAILS ======================= -->
<section class="page-break">
  <div class="page-title">
    <svg class="chev" width="42" height="32"><use href="#chev-out"/></svg>
    <h2>Vehicle Details</h2>
    <svg class="chev" width="42" height="32"><use href="#chev-in"/></svg>
  </div>

  <div class="details avoid">
    {{#each detailRows}}
    <div class="row"><div class="k">{{this.label}}</div><div>:</div><div class="v">{{this.value}}</div></div>
    {{/each}}
  </div>

  <div class="rating-box avoid">
    <div class="lbl">Overall rating of<br>the inspected vehicle</div>
    <div style="display:flex;gap:10px;align-items:center">
      <span class="badge {{scoreTone}}">{{ratingLabel}}</span>
      <div class="score-box {{scoreTone}}">{{overallScoreDisplay}} / 100<small>OVERALL SCORE</small></div>
    </div>
  </div>

  <div class="reco avoid">
    <div class="lbl">Recommendation <span class="badge {{verdictTone}}" style="margin-left:8px;vertical-align:middle">{{verdictLabel}}</span></div>
    <div style="font-size:12.5px;color:#374151">{{recommendationText}}</div>
    {{#if issues.length}}
    <ul style="margin:8px 0 0;padding-left:18px;font-size:12px">
      {{#each issues}}<li><strong>{{this.label}}</strong> — {{this.statusLabel}}{{#if this.note}}: {{this.note}}{{/if}}</li>{{/each}}
    </ul>
    {{/if}}
  </div>
</section>

<!-- ======================= 3. SUMMARY ======================= -->
<section class="page-break">
  <div class="page-title">
    <svg class="chev" width="42" height="32"><use href="#chev-out"/></svg>
    <h2>Inspection Summary</h2>
    <svg class="chev" width="42" height="32"><use href="#chev-in"/></svg>
  </div>
  <div class="page-sub">Your vehicle was evaluated across {{sectionSummaries.length}} key areas. Each score is out of 100, based on every check in that area.</div>

  {{#each sectionSummaries}}
  <div class="sum-card {{this.tone}}">
    <div>
      <h3>{{this.name}}</h3>
      <p>{{this.summary}}</p>
    </div>
    <div class="score-box {{this.tone}}">{{this.scoreDisplay}}<small>{{this.toneLabel}}</small></div>
  </div>
  {{/each}}
</section>

<!-- ======================= 4. ISSUES FOUND ======================= -->
{{#if issues.length}}
<section class="page-break">
  <div class="page-title">
    <svg class="chev" width="42" height="32"><use href="#chev-out"/></svg>
    <h2>Issues Found</h2>
    <svg class="chev" width="42" height="32"><use href="#chev-in"/></svg>
  </div>
  <div class="page-sub">Items flagged during the inspection that need your attention, with photos taken by the inspector.</div>

  {{#each issues}}
    {{#if this.photoUrl}}
    <div class="issue">
      <div class="ph">
        <img src="{{this.photoUrl}}" alt="{{this.label}}" />
        <div class="cap">{{this.label}}{{#if this.note}} — {{this.note}}{{/if}}</div>
      </div>
      <div class="body">
        <div><div class="t">{{this.label}}</div><div class="n">{{this.sectionName}}{{#if this.note}} · {{this.note}}{{/if}}</div></div>
        <span class="badge {{this.tone}}">{{this.statusLabel}}</span>
      </div>
    </div>
    {{else}}
    <div class="issue nophoto">
      <div class="body">
        <div><div class="t">{{this.label}}</div><div class="n">{{this.sectionName}}{{#if this.note}} · {{this.note}}{{/if}}</div></div>
        <span class="badge {{this.tone}}">{{this.statusLabel}}</span>
      </div>
    </div>
    {{/if}}
  {{/each}}
</section>
{{/if}}

<!-- ======================= 5. DETAILED CHECKLIST ======================= -->
<section class="page-break">
  <div class="page-title">
    <svg class="chev" width="42" height="32"><use href="#chev-out"/></svg>
    <h2>Detailed Checklist</h2>
    <svg class="chev" width="42" height="32"><use href="#chev-in"/></svg>
  </div>

  {{#each sections}}
  <div class="block">
    <div class="section-title">{{this.name}} <span>{{this.scoreDisplay}}</span></div>
    {{#each this.items}}
    <div class="item-row">
      <div class="item-head">
        <div>
          <div class="item-label">{{this.label}}</div>
          {{#if this.guidance}}<div class="item-guidance">{{this.guidance}}</div>{{/if}}
        </div>
        {{#if this.statusLabel}}<span class="badge {{this.tone}}">{{this.statusLabel}}</span>{{/if}}
      </div>
      {{#if this.numberDisplay}}<div style="margin-top:6px;font-size:12px">Value: <strong>{{this.numberDisplay}}</strong></div>{{/if}}
      {{#if this.textValue}}<div style="margin-top:6px;font-size:11.5px">{{this.textValue}}</div>{{/if}}
      {{#if this.subItemRows.length}}
      <div style="margin-top:4px">
        {{#each this.subItemRows}}<div class="subitem-row"><span class="k">{{this.label}}:</span> <strong>{{this.value}}</strong></div>{{/each}}
      </div>
      {{/if}}
      {{#if this.note}}<div class="item-note">{{this.note}}</div>{{/if}}
      {{#if this.photoUrls.length}}
      <div class="photos">
        {{#each this.photoUrls}}<img src="{{this}}" />{{/each}}
      </div>
      {{/if}}
    </div>
    {{/each}}
  </div>
  {{/each}}
</section>

<!-- ======================= 6. THANK YOU ======================= -->
<section class="page-break thanks">
  <div style="display:flex;align-items:center;gap:14px">
    <svg class="chev" width="42" height="32"><use href="#chev-out"/></svg>
    <h2>Thank you for choosing us!</h2>
    <svg class="chev" width="42" height="32"><use href="#chev-in"/></svg>
  </div>
  <p>
    Thank you for trusting Check My Car with your vehicle. By choosing a thorough, independent inspection you've
    made a better-informed decision for yourself and your family. If you have any questions about this report or
    the vehicle, we're happy to help.
  </p>
  <div class="big-brand">Check My Car<span class="dot"></span></div>
  <div style="color:var(--muted);font-size:13px;margin-top:4px">www.checkmycar.co.in</div>
  <div class="contact">
    <span>&#9742; +91 97901 63505</span>
    <span>&#127760; www.checkmycar.co.in</span>
  </div>
  <div class="disclaimer">
    This report reflects the vehicle's visual and functional condition at the time of inspection on
    {{inspectionDateFormatted}}, based on the checks listed above. It is not a guarantee against future mechanical
    failure and cannot be used for legal purposes. Report {{reportNumber}}.
  </div>
</section>

</body>
</html>
`;
