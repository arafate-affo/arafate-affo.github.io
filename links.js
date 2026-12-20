// ============================================================
//  VOS LIENS : collez l'adresse entre les guillemets, puis enregistrez.
//  Toutes les pages du site se mettent à jour automatiquement.
//  Exemple :  github: "https://github.com/mon-compte",
//  Tant que les guillemets sont vides, le nom s'affiche sans lien.
// ============================================================
const LINKS = {
  researchgate: "",
  scholar: "",
  github: "https://github.com/arafate-affo",
};

// ---- Ne rien modifier sous cette ligne ----
for (const [name, url] of Object.entries(LINKS)) {
  const item = document.querySelector(`[data-link="${name}"]`);
  if (!item || !url.trim()) continue;
  const link = document.createElement("a");
  link.href = url.trim();
  link.append(...item.childNodes);
  item.replaceWith(link);
}
