// L'heure et la saison de l'appareil changent la lumière et ce qui tombe derrière les vitres.
const LUMIERES = {
  matin: { ciel: '#e0a561', sol: '#2a120a', force: 1.35, haut: '#4a2c1c', bas: '#a86f38' },
  jour: { ciel: '#d9b48f', sol: '#24100c', force: 1.15, haut: '#3a2c26', bas: '#76604a' },
  soir: { ciel: '#c98a6a', sol: '#200a08', force: 1, haut: '#0c080a', bas: '#4a302c' },
};

export function lireAmbiance(date = new Date()) {
  const h = date.getHours();
  const m = date.getMonth();
  const moment = h >= 5 && h < 12 ? 'matin' : h >= 12 && h < 18 ? 'jour' : 'soir';
  const saison = m === 11 || m < 2 ? 1 : m >= 2 && m < 5 ? 2 : 0; // 1 neige, 2 pétales, 0 rien
  return { moment, saison, ...LUMIERES[moment] };
}

// Le numéro du jour local donne l'œuvre. On avance de 7 en 7 : jamais deux fois la même de suite.
export function oeuvreDuJour(nombre, date = new Date()) {
  const jour = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 864e5);
  return (jour * 7) % nombre;
}
