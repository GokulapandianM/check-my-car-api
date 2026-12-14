// Handlebars source for the generated PDF report. View logic (tone
// classification, label text, number formatting, photo URL resolution) is
// all precomputed in ReportsService before compiling — this template is
// pure presentation, no helpers registered beyond the Handlebars built-ins.
// Visual language (colors, radii, fonts) matches
// designs/CarBoy-print-12xokcv.dc.html's design tokens.
//
// Pagination: only the cover is forced onto its own page (via
// `break-after:page`) — everything after it (key findings, each checklist
// section, the closing note) flows as normal document content rather than
// each being forced onto a fresh page. Forcing every section onto its own
// page left most pages mostly blank whenever a section's content was
// shorter than a full page; letting content flow (with `break-inside:avoid`
// on individual cards/items so nothing splits mid-item) packs pages
// properly instead.
export const INSPECTION_REPORT_TEMPLATE = `
<!doctype html>
<html>
<head>
<meta charset="utf-8">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@600;700&family=Inter:wght@400;500;600&display=swap" rel="stylesheet">
<style>
  :root{
    --red:#E8333A; --red-dark:#c9282f;
    --ink:#111827; --muted:#6B7280; --card:#F8F9FA; --line:#E5E7EB;
    --radius:16px; --radius-sm:12px;
    --good-bg:#dcfce7; --good-fg:#15803d;
    --fair-bg:#fef3c7; --fair-fg:#b45309;
    --poor-bg:#fee2e2; --poor-fg:#b91c1c;
  }
  *{box-sizing:border-box}
  body{margin:0;font-family:'Inter',system-ui,sans-serif;color:var(--ink);font-size:13px;line-height:1.5}
  h1,h2,h3{font-family:'DM Sans',system-ui,sans-serif;margin:0;letter-spacing:-.01em}
  .cover{padding:4px 4px 20px}
  .block{padding:4px;margin-top:18px}
  .hero{break-inside:avoid}
  table.sections tr{break-inside:avoid}
  .brand{display:flex;align-items:baseline;gap:4px;font-family:'DM Sans',sans-serif;font-weight:700;font-size:20px}
  .brand .dot{width:7px;height:7px;border-radius:50%;background:var(--red);display:inline-block}
  .header-bar{display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid var(--ink);padding-bottom:14px;margin-bottom:20px}
  .meta-label{font-size:10px;text-transform:uppercase;letter-spacing:.05em;color:var(--muted);font-weight:600}
  .card{background:var(--card);border-radius:var(--radius);padding:16px 18px;border:1px solid var(--line)}
  .vehicle-photo{display:flex;align-items:center;justify-content:center;background:linear-gradient(180deg,#F1F3F5,#E5E7EB);border-radius:var(--radius);border:1px solid var(--line);padding:14px 0;margin-bottom:16px}
  .vehicle-photo .caption{position:relative;top:-6px;text-align:center;font-size:9.5px;color:var(--muted);letter-spacing:.03em}
  .badge{display:inline-block;padding:4px 12px;border-radius:100px;font-size:12px;font-weight:700;white-space:nowrap}
  .badge.good{background:var(--good-bg);color:var(--good-fg)}
  .badge.fair{background:var(--fair-bg);color:var(--fair-fg)}
  .badge.poor{background:var(--poor-bg);color:var(--poor-fg)}
  .badge.neutral{background:var(--line);color:var(--muted)}
  .score-circle{width:108px;height:108px;border-radius:50%;display:flex;flex-direction:column;align-items:center;justify-content:center;border:6px solid var(--line);flex:none}
  .score-circle.good{border-color:var(--good-fg)}
  .score-circle.neutral{border-color:var(--line)}
  .score-circle.fair{border-color:var(--fair-fg)}
  .score-circle.poor{border-color:var(--poor-fg)}
  .score-circle .num{font-family:'DM Sans',sans-serif;font-weight:700;font-size:30px}
  .vehicle-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:14px;margin-top:14px}
  .vehicle-grid .val{font-weight:600;font-size:13.5px;margin-top:3px}
  table.sections{width:100%;border-collapse:collapse;margin-top:8px}
  table.sections td,table.sections th{padding:9px 8px;border-bottom:1px solid var(--line);text-align:left;font-size:12.5px}
  table.sections th{color:var(--muted);font-size:10.5px;text-transform:uppercase;letter-spacing:.04em}
  .finding-card{border-left:4px solid var(--line);border-radius:8px;background:var(--card);padding:12px 16px;margin-bottom:10px;break-inside:avoid}
  .finding-card.poor{border-color:var(--poor-fg)}
  .finding-card.fair{border-color:var(--fair-fg)}
  .item-row{border:1px solid var(--line);border-radius:10px;padding:12px 14px;margin-bottom:10px;break-inside:avoid}
  .item-head{display:flex;justify-content:space-between;align-items:flex-start;gap:10px}
  .item-label{font-weight:600;font-size:13px}
  .item-guidance{color:var(--muted);font-size:11px;margin-top:2px}
  .item-note{margin-top:8px;font-size:11.5px;background:#fff;border:1px solid var(--line);border-radius:6px;padding:7px 9px}
  .photos{display:flex;gap:8px;margin-top:8px;flex-wrap:wrap}
  .photos img{width:112px;height:85px;object-fit:cover;border-radius:6px;border:1px solid var(--line)}
  .section-title{font-size:15px;font-weight:700;margin:0 0 10px;padding-bottom:6px;border-bottom:1px solid var(--line);break-after:avoid}
  .subitem-row{font-size:11.5px;margin-top:3px}
  .subitem-row .k{color:var(--muted)}
  .closing-note{margin-top:26px;padding-top:16px;border-top:1px solid var(--line);color:var(--muted);font-size:10.5px;text-align:center}
</style>
</head>
<body>

<div class="cover">
  <div class="header-bar">
    <div class="brand">Check My Car<span class="dot"></span></div>
    <div style="text-align:right">
      <div class="meta-label">Report {{reportNumber}}</div>
      <div style="font-size:11px;color:var(--muted)">Generated {{generatedAtFormatted}}</div>
    </div>
  </div>

  <div class="hero">
  <h1 style="font-size:21px;margin-bottom:4px">Vehicle Inspection Report</h1>
  <div style="color:var(--muted);font-size:12.5px;margin-bottom:16px">{{templateName}} &middot; Inspector: {{inspectorName}}</div>

  <!-- Placeholder front-body graphic — the booking/vehicle data model has
       no real vehicle-photo field yet (only per-checklist-item photos),
       so this is a stand-in until that exists, not a real photo of this
       specific car. -->
  <div class="vehicle-photo">
    <svg width="260" height="130" viewBox="0 0 260 130" xmlns="http://www.w3.org/2000/svg">
      <ellipse cx="130" cy="118" rx="112" ry="8" fill="#D1D5DB"/>
      <rect x="58" y="48" width="144" height="54" rx="16" fill="#9CA3AF"/>
      <rect x="86" y="22" width="88" height="36" rx="12" fill="#6B7280"/>
      <rect x="94" y="29" width="72" height="20" rx="6" fill="#CFE0F0"/>
      <rect x="128" y="20" width="4" height="8" fill="#E8333A"/>
      <rect x="96" y="78" width="40" height="16" rx="4" fill="#374151"/>
      <rect x="100" y="81" width="3" height="10" fill="#4B5563"/>
      <rect x="107" y="81" width="3" height="10" fill="#4B5563"/>
      <rect x="114" y="81" width="3" height="10" fill="#4B5563"/>
      <rect x="121" y="81" width="3" height="10" fill="#4B5563"/>
      <rect x="128" y="81" width="3" height="10" fill="#4B5563"/>
      <ellipse cx="78" cy="68" rx="11" ry="8" fill="#FDE68A"/>
      <ellipse cx="182" cy="68" rx="11" ry="8" fill="#FDE68A"/>
      <rect x="54" y="92" width="152" height="13" rx="6" fill="#1F2937"/>
      <circle cx="92" cy="106" r="16" fill="#111827"/>
      <circle cx="92" cy="106" r="7" fill="#9CA3AF"/>
      <circle cx="168" cy="106" r="16" fill="#111827"/>
      <circle cx="168" cy="106" r="7" fill="#9CA3AF"/>
    </svg>
  </div>
  <div class="vehicle-photo caption">Vehicle photo placeholder — {{vehicleTitle}}</div>

  <div class="vehicle-grid card">
    <div><div class="meta-label">Vehicle</div><div class="val">{{vehicleTitle}}</div></div>
    <div><div class="meta-label">Registration</div><div class="val">{{registrationNumber}}</div></div>
    <div><div class="meta-label">Fuel / Transmission</div><div class="val">{{fuelType}} / {{transmissionType}}</div></div>
    <div><div class="meta-label">City</div><div class="val">{{cityName}}</div></div>
  </div>

  <div style="display:flex;gap:24px;align-items:center;margin-top:20px">
    <div class="score-circle {{scoreTone}}">
      <div class="num">{{overallScoreDisplay}}</div>
      <div style="font-size:9.5px;color:var(--muted)">OUT OF 100</div>
    </div>
    <div>
      <div class="meta-label">Overall Rating</div>
      <div style="margin:5px 0 14px"><span class="badge {{scoreTone}}">{{ratingLabel}}</span></div>
      <div class="meta-label">Verdict</div>
      <div style="margin-top:5px"><span class="badge {{verdictTone}}">{{verdictLabel}}</span></div>
    </div>
  </div>
  </div>

  <div class="section-title" style="margin-top:20px">Score by Section</div>
  <table class="sections">
    <thead><tr><th>Section</th><th>Score</th><th></th></tr></thead>
    <tbody>
      {{#each sectionScores}}
      <tr>
        <td>{{this.sectionName}}</td>
        <td>{{this.scoreDisplay}}</td>
        <td><span class="badge {{this.tone}}">{{this.toneLabel}}</span></td>
      </tr>
      {{/each}}
    </tbody>
  </table>
</div>

{{#if keyFindings.length}}
<div class="block">
  <div class="section-title">Key Findings</div>
  <p style="color:var(--muted);font-size:11.5px;margin:0 0 14px">Items flagged during inspection that need the buyer's attention.</p>
  {{#each keyFindings}}
  <div class="finding-card {{this.tone}}">
    <div style="display:flex;justify-content:space-between;align-items:center;gap:10px">
      <strong>{{this.label}}</strong>
      <span class="badge {{this.tone}}">{{this.statusLabel}}</span>
    </div>
    {{#if this.note}}<div style="margin-top:6px;font-size:11.5px;color:var(--muted)">{{this.note}}</div>{{/if}}
  </div>
  {{/each}}
</div>
{{/if}}

{{#each sections}}
<div class="block">
  <div class="section-title">{{this.name}} <span style="color:var(--muted);font-weight:400;font-size:11.5px">({{this.scoreDisplay}})</span></div>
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

<div class="closing-note">
  This report was generated by Check My Car based on a visual and functional inspection performed on {{inspectionDateFormatted}}. It reflects the vehicle's condition only at the time of inspection and is not a guarantee against future mechanical failure.
  <div style="margin-top:6px;font-weight:600">Report {{reportNumber}}</div>
</div>

</body>
</html>
`;
