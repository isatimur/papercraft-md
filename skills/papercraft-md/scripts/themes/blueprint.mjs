// Blueprint: a drawing-office print. White lines on deep blue, a 5 mm grid, monospace capitals,
// and the title block on the right, where an engineering drawing keeps it.

const FALLBACK = '"Noto Sans Arabic","Noto Sans JP",ui-monospace,"SF Mono",Menlo,Consolas,monospace';

export default {
  id: 'blueprint',
  label: 'Blueprint',
  mood: 'White lines on drawing-office blue, monospace capitals, a 5 mm grid. Technical and exact.',
  fonts: ['IBM+Plex+Mono:wght@400;600'],
  css: `
.theme-blueprint{--paper:#14386a;--ink:#eef4ff;--cut:#ffffff;--fold:#a9d4ff;--glue:#a9d4ff;--glue-bg:rgba(255,255,255,.07);--dim:#c3d9f5;--accent:#ffd34d;
  font-family:"IBM Plex Mono",${FALLBACK};
  background-image:linear-gradient(rgba(255,255,255,.08) .2mm,transparent .2mm),linear-gradient(90deg,rgba(255,255,255,.08) .2mm,transparent .2mm);
  background-size:5mm 5mm;background-position:3mm 3mm}
.theme-blueprint .pc-head{flex-direction:row-reverse;align-items:stretch}
.theme-blueprint .pc-titles{flex:0 1 auto;border:.3mm solid var(--ink);padding:1.4mm 3mm;background-color:#14386a}
.theme-blueprint .pc-kicker{color:var(--accent);text-transform:uppercase;letter-spacing:.12em;font-size:2.4mm}
.theme-blueprint .pc-title{text-transform:uppercase;letter-spacing:.05em;font-size:4.6mm;font-weight:600;margin:.4mm 0 .6mm}
.theme-blueprint .pc-meta{font-size:2.5mm;text-transform:uppercase;letter-spacing:.03em}
.theme-blueprint .pc-legend{border-radius:0;background-color:#14386a;text-transform:uppercase;font-size:2.4mm;letter-spacing:.04em}
.theme-blueprint .pc-foot,.theme-blueprint .pc-strip{text-transform:uppercase;font-size:2.4mm;letter-spacing:.04em}
.theme-blueprint .pc-dimtext{font-size:2.6px}
.theme-blueprint .pc-art{font-weight:600}
`,
};
