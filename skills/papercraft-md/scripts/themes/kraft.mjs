// Kraft: the workbench sheet. Off-white stock with paper flecks, black ink, a rounded
// geometric sans, kraft-brown glue hatching and cutting-mat green for the small signals.

const FALLBACK = '"Noto Sans Arabic","Noto Sans JP",system-ui,-apple-system,"Segoe UI",sans-serif';

export default {
  id: 'kraft',
  label: 'Kraft workbench',
  mood: 'Off-white stock, black ink, kraft glue flaps and cutting-mat green. Friendly and clear.',
  fonts: ['Outfit:wght@400;600;700'],
  css: `
.theme-kraft{--paper:#f4f0e7;--ink:#191816;--cut:#191816;--fold:#191816;--glue:#7d5a31;--glue-bg:#e9d6b6;--dim:#d2600f;--accent:#0f6b4b;
  font-family:"Outfit",${FALLBACK};
  background-image:radial-gradient(circle at 22% 31%,rgba(120,95,60,.13) 0 .22mm,transparent .3mm),radial-gradient(circle at 71% 64%,rgba(120,95,60,.1) 0 .18mm,transparent .26mm),radial-gradient(circle at 48% 12%,rgba(255,255,255,.7) 0 .3mm,transparent .4mm);
  background-size:7mm 9mm,11mm 6mm,13mm 11mm}
.theme-kraft .pc-kicker{color:var(--accent);letter-spacing:.16em;text-transform:uppercase;font-size:2.5mm;font-weight:700;margin-bottom:.5mm}
.theme-kraft .pc-title{letter-spacing:-.012em;margin-bottom:.8mm}
.theme-kraft .pc-legend{border-radius:1.5mm;border-width:.35mm;background-color:rgba(255,255,255,.4)}
.theme-kraft .pc-scalebar{color:var(--accent);border-radius:.3mm}
.theme-kraft .pc-dimtext{font-weight:600;fill:var(--dim)}
`,
};
