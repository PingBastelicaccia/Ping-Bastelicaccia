/* Page Photos.
   - Sans ancre : un aperçu de chaque album (4 photos au plus, la dernière grisée avec « +N » s'il y en a plus).
   - Avec une ancre (photos.html#competition) : toutes les photos de cet album. */
(() => {
  "use strict";
  const { $, esc } = ASB;
  const albums = ALBUMS.slice();
  const connus = new Set(albums.map((a) => a.cle));
  // Une photo sans album, ou avec un album inconnu, va dans une rubrique « Autres ».
  if (PHOTOS.some((p) => !connus.has(p.album))) albums.push({ cle: "autres", nom: "Autres" });
  const photosDe = (cle) => PHOTOS.filter((p) => (cle === "autres" ? !connus.has(p.album) : p.album === cle));
  const compte = (n) => (n ? `${n} photo${n > 1 ? "s" : ""}` : "Les photos arrivent bientôt.");

  function navigation(actif) {
    $("#albums").innerHTML = [`<a class="chip" href="#" data-album="" aria-current="${actif ? "false" : "page"}">Tout</a>`]
      .concat(albums.map((a) => `<a class="chip" href="#${esc(a.cle)}" data-album="${esc(a.cle)}" aria-current="${a.cle === actif ? "page" : "false"}">${esc(a.nom)} <span class="chip-n">${photosDe(a.cle).length}</span></a>`))
      .join("");
  }

  function vueGenerale() {
    navigation("");
    $("#sous-galeries").innerHTML = albums.map((a) => `<section class="album" aria-labelledby="t-${esc(a.cle)}">
        <div class="album-tete">
          <h2 class="titre-bloc" id="t-${esc(a.cle)}" data-r="mots"><a href="#${esc(a.cle)}">${esc(a.nom)}</a></h2>
          <p class="discret">${esc(compte(photosDe(a.cle).length))}</p>
        </div>
        <div class="apercu" data-apercu="${esc(a.cle)}"></div>
        ${photosDe(a.cle).length > 4 ? `<p class="album-suite"><a class="lien" href="#${esc(a.cle)}">Voir tout l'album ${esc(a.nom)}</a></p>` : ""}
      </section>`).join("");
    albums.forEach((a) => {
      const photos = photosDe(a.cle);
      ASB.apercu(document.querySelector(`[data-apercu="${a.cle}"]`), photos,
        { lien: `#${a.cle}`, libelle: `Voir les ${photos.length} photos de l'album ${a.nom}` });
    });
  }

  function vueAlbum(a) {
    navigation(a.cle);
    const photos = photosDe(a.cle);
    $("#sous-galeries").innerHTML = `<section class="album" aria-labelledby="t-album">
        <p class="album-retour"><a class="lien" href="#">Toutes les photos</a></p>
        <div class="album-tete">
          <h2 class="titre-bloc" id="t-album" tabindex="-1">${esc(a.nom)}</h2>
          <p class="discret">${esc(compte(photos.length))}</p>
        </div>
        <div class="galerie-bandes" id="galerie-album"></div>
      </section>`;
    if (photos.length) ASB.galerie($("#galerie-album"), photos);
    else ASB.apercu($("#galerie-album"), [], null);
  }

  function afficher(defiler) {
    const cle = decodeURIComponent(window.location.hash.slice(1));
    const a = albums.find((x) => x.cle === cle);
    if (a) vueAlbum(a); else vueGenerale();
    if (defiler) {
      window.scrollTo({ top: Math.max(0, $("#albums").getBoundingClientRect().top + window.scrollY - 96), behavior: ASB.ANIM ? "smooth" : "auto" });
      if (a) $("#t-album").focus({ preventScroll: true });
    }
  }
  window.addEventListener("hashchange", () => afficher(true));
  afficher(false);
})();
