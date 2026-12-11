// Studio: the die-maker's proof. White sheet, red cuts and blue creases as a cutting plotter
// reads them, one heavy condensed headline over a black rule, and a legend with no box.

const FALLBACK = '"Noto Sans Arabic","Noto Sans JP","Helvetica Neue",Arial,sans-serif';

export default {
  id: 'studio',
  label: 'Studio proof',
  mood: 'White sheet, red cuts, blue creases, a heavy condensed headline. A packaging studio proof.',
  fonts: ['Barlow:wght@400;600', 'Barlow+Condensed:wght@600;700'],
  css: `
.theme-studio{--paper:#ffffff;--ink:#0d0d0d;--cut:#e4002b;--fold:#0047bb;--glue:#0d0d0d;--glue-bg:#f1f1f1;--dim:#0d0d0d;--accent:#e4002b;
  font-family:"Barlow",${FALLBACK}}
.theme-studio .pc-head{border-bottom:.6mm solid var(--ink);align-items:flex-end;padding-bottom:1.6mm}
.theme-studio .pc-kicker{font-size:2.5mm;text-transform:uppercase;letter-spacing:.14em;font-weight:600}
.theme-studio .pc-title{font-family:"Barlow Condensed",${FALLBACK};font-size:8.4mm;line-height:1;text-transform:uppercase;letter-spacing:.005em;font-weight:700}
.theme-studio .pc-title span{font-weight:600;color:var(--accent)}
.theme-studio .pc-meta{font-size:2.6mm;display:inline-block;margin-inline-end:4mm;max-width:100%}
.theme-studio .pc-legend{border:0;padding:0;gap:.6mm;font-size:2.6mm}
.theme-studio .pc-foot{border-top:.25mm solid var(--ink);padding-top:1.4mm;align-items:center}
.theme-studio .pc-scalebar{height:1.6mm}
.theme-studio .pc-art{font-family:"Barlow Condensed",${FALLBACK};letter-spacing:.04em}
.theme-studio .pc-label{opacity:1}
`,
};
