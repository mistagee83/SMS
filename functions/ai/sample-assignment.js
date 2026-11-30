// A model-shaped answer for the task generator in fake mode (emulator without a key).
export const SAMPLE_OUT = {
  title: 'Próba feladat · Tavaszi kampány',
  company: { name: 'Bodza Kávézó', description: 'Kis kávézó Révhalom főterén, saját süteményekkel.' },
  brief: 'A Bodza Kávézó tavasszal bevezeti a reggeli menüt. A cél, hogy minél többen foglaljanak asztalt online. 14 nap, 50 000 Ft.',
  goal: 'leads',
  product: { price: 2900, landing_quality: 6, offer_strength: 7 },
  home_region: 'Révhalom',
  regions: [
    { name: 'Dunavár', share_percent: 35, persona_weight: 1 }, { name: 'Révhalom', share_percent: 6, persona_weight: 10 },
    { name: 'Napkút', share_percent: 25, persona_weight: 1 }, { name: 'Tölgyesd', share_percent: 20, persona_weight: 1 },
    { name: 'Kalászd', share_percent: 14, persona_weight: 2 },
  ],
  interests: [
    { name: 'Kávé', share_percent: 15, persona_weight: 10 }, { name: 'Reggeli és brunch', share_percent: 7, persona_weight: 9 },
    { name: 'Sütemények', share_percent: 9, persona_weight: 8 }, { name: 'Helyi programok', share_percent: 6, persona_weight: 6 },
    { name: 'Egészséges étkezés', share_percent: 12, persona_weight: 4 }, { name: 'Futball', share_percent: 15, persona_weight: 1 },
    { name: 'Számítógépes játékok', share_percent: 12, persona_weight: 1 }, { name: 'Divat', share_percent: 16, persona_weight: 3 },
  ],
  persona_cells: [
    { age: '25-34', gender: 'f', weight: 9 }, { age: '25-34', gender: 'm', weight: 7 }, { age: '35-44', gender: 'f', weight: 8 },
    { age: '35-44', gender: 'm', weight: 6 }, { age: '18-24', gender: 'f', weight: 6 }, { age: '65+', gender: 'm', weight: 2 },
  ],
  active_hours: [7, 8, 9, 12, 17, 18],
  followers: { fb: 900, ig: 1400 },
  weekday_conversion_percent: [90, 90, 95, 100, 110, 130, 120],
  landing_url: 'https://bodzakavezo.hu/foglalas',
};
