// Crée les textes en vrai HTML, par-dessus la 3D.
export function element(balise, classe, texte) {
  const e = document.createElement(balise);
  if (classe) e.className = classe;
  // Espace insécable avant ? ! : ; et dans les guillemets, pour ne jamais les isoler en début de ligne
  if (texte) e.textContent = texte.replace(/ ([?!:;»])/g, '\u00a0$1').replace(/« /g, '«\u00a0');
  return e;
}

export function creerTitre(textes) {
  const titre = element('header', 'fixe titre');
  titre.append(element('h1', '', textes.nom), element('p', '', textes.sousTitre), element('p', 'surnom', textes.surnom));
  return titre;
}

export function creerCoin(salle) {
  const coin = element('h2', 'fixe coin');
  coin.style.fontWeight = 400;
  coin.append(element('span', '', salle.numero), element('span', '', salle.nom));
  return coin;
}
