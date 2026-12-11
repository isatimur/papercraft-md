// Sketch: the notebook page. Dot-grid paper, pencil lines, orange folds, handwriting,
// and the legend on a yellow sticky note.

const FALLBACK = '"Noto Sans Arabic","Noto Sans JP","Comic Sans MS","Segoe Print",cursive';

export default {
  id: 'sketch',
  label: 'Sketchbook',
  mood: 'Dot-grid paper, pencil lines, orange folds, handwriting and a sticky-note legend. Workshop mood.',
  fonts: ['Caveat:wght@500;700', 'Patrick+Hand'],
  css: `
.theme-sketch{--paper:#fffdf6;--ink:#2b2b33;--cut:#2b2b33;--fold:#e0592a;--glue:#2b2b33;--glue-bg:#ffe873;--dim:#1d5fc4;--accent:#1d5fc4;
  font-family:"Patrick Hand",${FALLBACK};font-size:3.4mm;
  background-image:radial-gradient(circle,rgba(43,43,51,.28) 0 .22mm,transparent .3mm);background-size:5mm 5mm}
.theme-sketch .pc-kicker{font-size:3.2mm;color:var(--fold);font-weight:400}
.theme-sketch .pc-title{font-family:"Caveat",${FALLBACK};font-size:9mm;line-height:.95;font-weight:700}
.theme-sketch .pc-title span{font-weight:500}
.theme-sketch .pc-meta{font-size:3.2mm;line-height:1.15}
.theme-sketch .pc-head{overflow:visible}
.theme-sketch .pc-legend{border:0;border-radius:.3mm;background-color:#ffe873;transform:rotate(1.6deg);box-shadow:.4mm .8mm 1.6mm rgba(0,0,0,.18);font-size:3.1mm;gap:.6mm;margin:.6mm 1mm 0 0}
.theme-sketch .pc-dimtext{fill:var(--dim);font-size:3.3px}
.theme-sketch .pc-art{font-family:"Caveat",${FALLBACK};font-weight:700}
.theme-sketch .pc-label{letter-spacing:.08em;font-size:3.2px}
.theme-sketch .pc-foot,.theme-sketch .pc-strip{font-size:3.1mm}
`,
};
