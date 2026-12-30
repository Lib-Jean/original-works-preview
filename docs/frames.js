export const frameFinishes = {
  oak: { label: 'Natural oak', swatch: '#b48656', color: 'bc8a58', material: 1, edge: '#795333' },
  whiteOak: { label: 'Pale white oak', swatch: '#d1ba95', color: 'd3b994', material: 1, edge: '#9c835e' },
  honey: { label: 'Honey maple', swatch: '#ba8752', color: 'cb995f', material: 1, edge: '#8c5c33' },
  cherry: { label: 'Warm cherry', swatch: '#9c593d', color: 'ac6342', material: 1, edge: '#663824' },
  walnut: { label: 'Dark walnut', swatch: '#684936', color: '714d37', material: 1, edge: '#382a20' },
  espresso: { label: 'Espresso', swatch: '#453429', color: '554032', material: 1, edge: '#2e211c' },
  ivory: { label: 'Warm ivory', swatch: '#e7e0d2', color: 'e5ddcd', material: 4, edge: '#a59b89' },
  black: { label: 'Matte black', swatch: '#353532', color: '3a3a35', material: 4, edge: '#171813' },
  olive: { label: 'Smoked olive', swatch: '#72755b', color: '78795b', material: 4, edge: '#494f39' },
  brass: { label: 'Antique brass', swatch: '#a98852', color: 'b58f52', material: 0, edge: '#634a2e' },
  bronze: { label: 'Muted bronze', swatch: '#795f48', color: '8b6f54', material: 0, edge: '#4e3d31' },
  silver: { label: 'Soft silver', swatch: '#a7a6a0', color: 'b3b0a9', material: 0, edge: '#706e66' },
};

export function fillFrameOptions(select) {
  select.replaceChildren(...Object.entries(frameFinishes).map(([value, frame]) => new Option(frame.label, value)));
}
