// Le numéro du jour local donne l'œuvre. On avance de 7 en 7 : jamais deux fois la même de suite.
export function oeuvreDuJour(nombre, date = new Date()) {
  const jour = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 864e5);
  return (jour * 7) % nombre;
}
