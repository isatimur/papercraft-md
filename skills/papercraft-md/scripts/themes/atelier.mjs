// Atelier: a boutique pattern sheet. Pale stone paper, aubergine ink, a centred italic serif
// title between the legend and the edge, small capitals for the facts.

const FALLBACK = '"Noto Naskh Arabic","Noto Serif JP",Georgia,"Times New Roman",serif';
const SANS = '"Jost","Noto Sans Arabic","Noto Sans JP",system-ui,sans-serif';

export default {
  id: 'atelier',
  label: 'Atelier pattern',
  mood: 'Pale stone paper, aubergine ink, a centred italic serif. For gift boxes and small makers.',
  fonts: ['Cormorant+Garamond:ital,wght@0,500;0,700;1,600', 'Jost:wght@400;500'],
  css: `
.theme-atelier{--paper:#f0eef1;--ink:#33203a;--cut:#33203a;--fold:#7c4f8a;--glue:#9b72a6;--glue-bg:#e4dbe8;--dim:#5a4660;--accent:#7a3e8c;
  font-family:${SANS}}
.theme-atelier::after{content:"";position:absolute;inset:4mm;border:.25mm solid var(--glue);pointer-events:none}
.theme-atelier .pc-head{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,auto) minmax(0,1fr);align-items:start}
.theme-atelier .pc-titles{grid-column:2;text-align:center}
.theme-atelier .pc-legend{grid-column:3;justify-self:end;border:0;border-inline-start:.25mm solid var(--glue);border-radius:0;padding:.5mm 0 .5mm 3mm;font-size:2.6mm}
.theme-atelier .pc-kicker{font-size:2.4mm;letter-spacing:.3em;text-transform:uppercase;font-weight:500;color:var(--accent)}
.theme-atelier .pc-title{font-family:"Cormorant Garamond",${FALLBACK};font-style:italic;font-weight:600;font-size:8mm;line-height:1.05;margin:.3mm 0 .8mm}
.theme-atelier .pc-title span{font-weight:500}
.theme-atelier .pc-meta{font-size:2.5mm;letter-spacing:.08em;text-transform:uppercase}
.theme-atelier .pc-foot,.theme-atelier .pc-strip{font-size:2.4mm;letter-spacing:.06em;text-transform:uppercase}
.theme-atelier .pc-art{font-family:"Cormorant Garamond",${FALLBACK};font-style:italic;font-weight:700;letter-spacing:0}
.theme-atelier .pc-scalebar{height:1.4mm;border-width:.2mm}
`,
};
