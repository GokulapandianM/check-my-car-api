// Handlebars source for the payment receipt PDF. All values are
// precomputed display strings (see ReceiptService); Handlebars escapes them.
//
// Deliberately titled "Payment Receipt", not "Tax Invoice": the business
// isn't GST-registered yet, so it must not look like a GST invoice.
export const RECEIPT_TEMPLATE = `
<!doctype html>
<html>
<head>
<meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@600;800&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>
  :root{--red:#E8333A;--ink:#111827;--muted:#6B7280;--line:#E5E7EB;--card:#F8F9FA;
        --good-bg:#DCFCE7;--good-fg:#15803D;--fair-bg:#FEF3C7;--fair-fg:#B45309;--poor-bg:#FEE2E2;--poor-fg:#B91C1C}
  *{box-sizing:border-box}
  body{margin:0;font-family:'Inter',system-ui,sans-serif;color:var(--ink);font-size:12.5px;line-height:1.5}
  .top{display:flex;justify-content:space-between;align-items:center;border-bottom:3px solid var(--ink);padding-bottom:14px}
  .brand{display:flex;align-items:center;gap:14px}
  .logo{width:92px;height:92px}
  .biz .name{font-family:'DM Sans',sans-serif;font-weight:800;font-size:22px}
  .biz .meta{color:var(--muted);font-size:11px;line-height:1.6}
  .doc{text-align:right}
  .doc h1{font-family:'DM Sans',sans-serif;font-weight:800;font-size:24px;margin:0;color:var(--red)}
  .doc .meta{color:var(--muted);font-size:11px;line-height:1.7}
  .doc .meta b{color:var(--ink)}
  .status{display:inline-block;margin-top:8px;padding:5px 14px;border-radius:100px;font-weight:700;font-size:12px;letter-spacing:.04em}
  .status.good{background:var(--good-bg);color:var(--good-fg)}
  .status.fair{background:var(--fair-bg);color:var(--fair-fg)}
  .status.poor{background:var(--poor-bg);color:var(--poor-fg)}
  .grid{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-top:20px}
  .card{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:12px 16px}
  .label{font-size:10px;font-weight:700;letter-spacing:.06em;color:var(--muted);text-transform:uppercase;margin-bottom:6px}
  .row{display:flex;justify-content:space-between;gap:12px;padding:3px 0}
  .row .k{color:var(--muted)}
  .row .v{font-weight:600;text-align:right}
  table{width:100%;border-collapse:collapse;margin-top:20px}
  th{background:var(--ink);color:#fff;text-align:left;font-size:11px;letter-spacing:.04em;padding:9px 12px}
  th:last-child,td:last-child{text-align:right}
  td{padding:11px 12px;border-bottom:1px solid var(--line);vertical-align:top}
  td .sub{color:var(--muted);font-size:11px;margin-top:2px}
  .totals{margin-left:auto;width:300px;margin-top:10px}
  .totals .row{padding:5px 12px}
  .totals .grand{border-top:2px solid var(--ink);margin-top:4px;padding-top:9px;font-size:15px}
  .totals .grand .v{color:var(--red);font-family:'DM Sans',sans-serif;font-weight:800;font-size:18px}
  .note{margin-top:26px;padding:12px 16px;border-left:4px solid var(--red);background:var(--card);border-radius:8px;font-size:11px;color:#374151}
  .foot{margin-top:28px;text-align:center;color:var(--muted);font-size:10.5px}
</style>
</head>
<body>
  <div class="top">
    <div class="brand">
      <div class="logo">{{{logoSvg}}}</div>
      <div class="biz">
        <div class="name">Check My Car</div>
        <div class="meta">Car Inspection Services · Chennai, Tamil Nadu<br>+91 97901 63505 · www.checkmycar.co.in</div>
      </div>
    </div>
    <div class="doc">
      <h1>Payment Receipt</h1>
      <div class="meta">Receipt No: <b>{{receiptNumber}}</b><br>Date: <b>{{receiptDate}}</b></div>
      <span class="status {{statusTone}}">{{statusLabel}}</span>
    </div>
  </div>

  <div class="grid">
    <div class="card">
      <div class="label">Billed to</div>
      <div style="font-weight:700;font-size:13.5px">{{customerName}}</div>
      <div style="color:var(--muted)">{{customerPhone}}{{#if customerEmail}} · {{customerEmail}}{{/if}}</div>
      {{#if address}}<div style="color:var(--muted);margin-top:4px">{{address}}</div>{{/if}}
    </div>
    <div class="card">
      <div class="label">Payment details</div>
      <div class="row"><span class="k">Payment ID</span><span class="v">{{paymentId}}</span></div>
      <div class="row"><span class="k">Order ID</span><span class="v">{{orderId}}</span></div>
      <div class="row"><span class="k">Method</span><span class="v">{{paymentMethod}}</span></div>
      <div class="row"><span class="k">Paid on</span><span class="v">{{paidOn}}</span></div>
    </div>
  </div>

  <table>
    <thead><tr><th>Description</th><th>Booking</th><th>Amount</th></tr></thead>
    <tbody>
      <tr>
        <td>
          <div style="font-weight:700">{{serviceLabel}}{{#if seaterLabel}} · {{seaterLabel}}{{/if}}</div>
          <div class="sub">{{vehicleTitle}}{{#if registrationNumber}} · {{registrationNumber}}{{/if}}</div>
          <div class="sub">Inspection on {{scheduleLabel}}{{#if cityName}} · {{cityName}}{{/if}}</div>
        </td>
        <td>{{bookingNumber}}</td>
        <td style="font-weight:600">{{basePrice}}</td>
      </tr>
    </tbody>
  </table>

  <div class="totals">
    <div class="row"><span class="k">Subtotal</span><span class="v">{{basePrice}}</span></div>
    {{#if discount}}<div class="row"><span class="k">Discount{{#if couponCode}} ({{couponCode}}){{/if}}</span><span class="v">− {{discount}}</span></div>{{/if}}
    <div class="row grand"><span class="k" style="color:var(--ink);font-weight:700">{{totalLabel}}</span><span class="v">{{total}}</span></div>
  </div>

  <div class="note">
    {{statusNote}} This is a payment receipt for the service booked above and is not a tax invoice.
    For any questions, call +91 97901 63505 quoting booking {{bookingNumber}}.
  </div>

  <div class="foot">Thank you for choosing Check My Car · This is a computer-generated receipt and needs no signature.</div>
</body>
</html>
`;
