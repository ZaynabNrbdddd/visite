// Crée un élément HTML avec son texte.
export function element(balise, classe, texte) {
  const e = document.createElement(balise);
  if (classe) e.className = classe;
  if (texte) e.textContent = composer(texte);
  return e;
}

// Finitions d'imprimeur : apostrophes courbes, et espaces insécables avant ? ! : ; et dans les guillemets
export function composer(texte) {
  return texte.replace(/'/g, '\u2019').replace(/ ([?!:;»])/g, '\u00a0$1').replace(/« /g, '«\u00a0');
}
