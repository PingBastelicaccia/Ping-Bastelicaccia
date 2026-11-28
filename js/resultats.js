/* Page Résultats : lit le bloc de texte de resultats.html, regroupe les lignes
   par compétition (de la plus récente à la plus ancienne), puis par saison.
   La compétition la plus récente est ouverte, les autres se déplient au clic.
   8 compétitions par page, recherche par prénom. */
(() => {
  "use strict";
  const { $, esc, f } = ASB;
  const PAR_PAGE = 8;

  /* ---------- Outils ---------- */
  const sansAccent = (t) => String(t).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? "s" : ""}`;
  const moisCourt = new Intl.DateTimeFormat("fr-FR", { month: "short" });

  function lireDate(txt) {
    const t = txt.trim();
    let m = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    if (m) return new Date(+m[1], +m[2] - 1, +m[3]);
    m = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
    if (m) return new Date(m[3].length === 2 ? 2000 + +m[3] : +m[3], +m[2] - 1, +m[1]);
    return null;
  }
  const decouperLigne = (l) => l.split(/\s*[;\t|]\s*/).map((x) => x.trim()).filter((x, i, t) => x !== "" || i < t.length - 1);

  const valeurPlace = (p) => { const m = String(p).match(/\d+/); return m ? Number(m[0]) : Infinity; };
  function placeAffichee(p) {
    const t = String(p).trim();
    if (/^\d+$/.test(t)) return t === "1" ? "1er" : `${t}e`;
    return t || "-";
  }

  /* Le lieu : 3e champ de la ligne ==, sinon une ville connue en fin de nom
     (« Critérium régional, Borgo » ou « Top jeunes départemental Sartène »). */
  const VILLES = [...new Set([
    "Ajaccio", "Bastia", "Bonifacio", "Borgo", "Sartène", "Porto-Vecchio", "Corte", "Calvi",
    "Propriano", "L'Île-Rousse", "Bastelicaccia", "Biguglia", "Lucciana", "Furiani",
    "Ghisonaccia", "Aléria", "Porticcio", "Cauro"
  ].concat(EVENEMENTS.map((e) => e.lieu).filter(Boolean)))].sort((a, b) => b.length - a.length);

  function separerLieu(nom, lieu) {
    if (lieu) return { nom, lieu };
    const n = sansAccent(nom);
    for (const v of VILLES) {
      const sv = sansAccent(v);
      const avant = n.charAt(n.length - sv.length - 1);
      if (n.endsWith(sv) && (avant === " " || avant === ",")) {
        const reste = nom.slice(0, nom.length - v.length).replace(/[\s,]+$/, "");
        if (reste) return { nom: reste, lieu: v };
      }
    }
    return { nom, lieu: "" };
  }

  /* « Sacha(poule1) » donne Sacha + l'étiquette « Poule 1 » */
  function joueur(brut, place, n) {
    let prenom = brut.trim(), info = "";
    const m = prenom.match(/^(.*?)\s*\(([^()]*)\)\s*$/);
    if (m && m[1].trim()) {
      prenom = m[1].trim();
      info = m[2].replace(/\s+/g, " ").trim().replace(/([a-zà-ÿ])(\d)/gi, "$1 $2");
      info = info.charAt(0).toUpperCase() + info.slice(1);
    }
    return { prenom, info, place, v: valeurPlace(place), n, cle: sansAccent(prenom) };
  }

  /* ---------- Lecture du bloc de texte ---------- */
  function lire(texte) {
    const comps = new Map();
    const erreurs = [];
    let courante = null, ordre = 0;
    const compDe = (d, nomBrut, lieuBrut) => {
      const nom0 = (nomBrut || "").trim() || "Compétition";
      const cle = `${+d}|${sansAccent(nom0)}|${sansAccent(lieuBrut)}`;
      if (!comps.has(cle)) {
        const { nom, lieu } = separerLieu(nom0, lieuBrut);
        comps.set(cle, { id: `c${ordre}`, d, nom, lieu, ordre: ordre++, lignes: [] });
      }
      return comps.get(cle);
    };
    texte.split(/\r?\n/).forEach((brute, n) => {
      const l = brute.trim();
      if (!l || l.startsWith("#")) return;
      if (l.startsWith("==")) {
        const [date, nom, ...lieu] = decouperLigne(l.replace(/^=+\s*/, ""));
        const d = lireDate(date || "");
        if (!d) { erreurs.push(`ligne ${n + 1} : date illisible « ${date} »`); courante = null; return; }
        courante = compDe(d, nom, lieu.join(", "));
        return;
      }
      const champs = decouperLigne(l);
      if (champs.length >= 4) { // format complet : date ; compétition ; prénom ; place
        const d = lireDate(champs[0]);
        if (!d) { erreurs.push(`ligne ${n + 1} : date illisible « ${champs[0]} »`); return; }
        compDe(d, champs[1], "").lignes.push(joueur(champs[2], champs[3], n));
        return;
      }
      if (!courante) { erreurs.push(`ligne ${n + 1} : aucune compétition au-dessus (ligne == manquante)`); return; }
      courante.lignes.push(joueur(champs[0], champs[1] || "", n));
    });
    const liste = [...comps.values()].filter((c) => c.lignes.length);
    liste.forEach((c) => c.lignes.sort((a, b) => a.v - b.v || a.n - b.n));
    liste.sort((a, b) => b.d - a.d || a.ordre - b.ordre);
    return { comps: liste, erreurs };
  }

  const { comps, erreurs } = lire($("#resultats-donnees")?.textContent || "");
  if (erreurs.length) console.warn("Résultats : lignes ignorées\n" + erreurs.join("\n"));
  $("#res-exemple").hidden = !(SITE.brouillon && comps.some((c) => c.lignes.some((l) => /^Exemple\b/i.test(l.prenom))));

  /* La saison va de septembre à août */
  const saison = (d) => { const a = d.getMonth() >= 8 ? d.getFullYear() : d.getFullYear() - 1; return `${a}-${a + 1}`; };
  const bilans = {};
  comps.forEach((c) => {
    const b = bilans[saison(c.d)] ||= { comps: 0, podiums: 0, victoires: 0 };
    b.comps++;
    c.lignes.forEach((l) => { if (l.v <= 3) b.podiums++; if (l.v === 1) b.victoires++; });
  });
  function texteBilan(b) {
    let t = pluriel(b.comps, "compétition");
    if (b.podiums) t += `, ${pluriel(b.podiums, "podium")}`;
    if (b.victoires) t += ` dont ${pluriel(b.victoires, "victoire")}`;
    return t;
  }

  /* ---------- État ---------- */
  const liste = $("#res-liste");
  const recherche = $("#res-recherche");
  const boutonTout = $("#res-tout");
  let page = 0, pages = 1, visibles = [];
  let ouvertes = new Set(comps.length ? [comps[0].id] : []);
  let avantRecherche = null;

  /* ---------- Navigation entre les pages ---------- */
  const fleche = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
  const ICONES = {
    premiere: fleche("M12 6l-6 6 6 6M18 6l-6 6 6 6"),
    prec: fleche("M15 6l-6 6 6 6"),
    suiv: fleche("M9 6l6 6-6 6"),
    derniere: fleche("M6 6l6 6-6 6M12 6l6 6-6 6")
  };
  const ETIQUETTES = {
    premiere: "Compétitions les plus récentes",
    prec: "Page précédente, plus récente",
    suiv: "Page suivante, plus ancienne",
    derniere: "Compétitions les plus anciennes"
  };
  function construirePager(el, suffixe) {
    el.innerHTML = `<button class="btn-rond" type="button" data-aller="premiere" aria-label="${ETIQUETTES.premiere}">${ICONES.premiere}</button>`
      + `<button class="btn-rond" type="button" data-aller="prec" aria-label="${ETIQUETTES.prec}">${ICONES.prec}</button>`
      + `<label class="pager-saisie" for="page-${suffixe}"><span class="vh">Page</span><input id="page-${suffixe}" type="number" inputmode="numeric" min="1" value="1"><span class="pager-total" aria-hidden="true"></span><span class="vh pager-total-vh"></span></label>`
      + `<button class="btn-rond" type="button" data-aller="suiv" aria-label="${ETIQUETTES.suiv}">${ICONES.suiv}</button>`
      + `<button class="btn-rond" type="button" data-aller="derniere" aria-label="${ETIQUETTES.derniere}">${ICONES.derniere}</button>`;
    el.querySelectorAll("[data-aller]").forEach((b) => b.addEventListener("click", () => {
      const cible = { premiere: 0, prec: page - 1, suiv: page + 1, derniere: pages - 1 }[b.dataset.aller];
      aller(cible, el.id === "pager-bas");
    }));
    const saisie = el.querySelector("input");
    const valider = () => aller(Number(saisie.value) - 1, el.id === "pager-bas");
    saisie.addEventListener("change", valider);
    saisie.addEventListener("keydown", (ev) => { if (ev.key === "Enter") { ev.preventDefault(); valider(); } });
  }
  const pagers = [$("#pager-haut"), $("#pager-bas")];
  pagers.forEach((el, i) => construirePager(el, i ? "bas" : "haut"));

  function aller(cible, depuisLeBas) {
    page = Number.isFinite(cible) ? Math.min(pages - 1, Math.max(0, Math.round(cible))) : page;
    afficher();
    if (depuisLeBas) $("#res-haut").scrollIntoView({ behavior: ASB.ANIM ? "smooth" : "auto", block: "start" });
  }

  /* ---------- Affichage ---------- */
  function surligner(texte, q) {
    if (!q) return esc(texte);
    const car = [...texte];
    const norm = car.map((c) => sansAccent(c));
    const joint = norm.join("");
    const i = joint.indexOf(q);
    if (i < 0) return esc(texte);
    let pos = 0, debut = -1, fin = -1;
    norm.forEach((n, k) => {
      if (debut < 0 && pos >= i) debut = k;
      pos += n.length;
      if (fin < 0 && pos >= i + q.length) fin = k + 1;
    });
    return esc(car.slice(0, debut).join("")) + `<mark>${esc(car.slice(debut, fin).join(""))}</mark>` + esc(car.slice(fin).join(""));
  }

  const CHEVRON = `<svg class="chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>`;

  /* Une ligne joueur : place, prénom, et l'étiquette seulement hors des poules */
  function ligneJoueur(l, q, avecInfo) {
    const podium = l.v <= 3 ? ` place-${l.v}` : "";
    return `<li class="joueur"><span class="place${podium}">${esc(placeAffichee(l.place))}</span>`
      + `<span class="j-nom">${surligner(l.prenom, q)}</span>`
      + (avecInfo && l.info ? `<span class="j-info">${esc(l.info)}</span>` : "") + `</li>`;
  }

  /* Le détail d'une compétition : regroupé par poule (ou tableau) quand les
     prénoms en ont une, chaque poule avec son propre classement. */
  function detailJoueurs(lignes, q) {
    if (!lignes.some((l) => l.info)) {
      return `<ol class="joueurs joueurs-colonnes">${lignes.map((l) => ligneJoueur(l, q, false)).join("")}</ol>`;
    }
    const groupes = new Map();
    lignes.forEach((l) => {
      const cle = sansAccent(l.info);
      if (!groupes.has(cle)) groupes.set(cle, { nom: l.info, lignes: [] });
      groupes.get(cle).lignes.push(l);
    });
    const ordre = [...groupes.entries()].sort(([a], [b]) => (a === "") - (b === "") || a.localeCompare(b, "fr", { numeric: true, sensitivity: "base" }));
    return `<div class="groupes">` + ordre.map(([, g]) => `<div class="groupe"><h4>${esc(g.nom || "Autres")}</h4>`
      + `<ol class="joueurs">${g.lignes.map((l) => ligneJoueur(l, q, false)).join("")}</ol></div>`).join("") + `</div>`;
  }

  function carte(c, lignes, q) {
    const ouverte = ouvertes.has(c.id);
    const podiums = lignes.filter((l) => l.v <= 3);
    const victoires = podiums.filter((l) => l.v === 1).length;
    const meilleure = lignes.reduce((m, l) => (l.v < m.v ? l : m), lignes[0]);
    const resume = podiums.length
      ? pluriel(podiums.length, "podium") + (victoires ? ` dont ${pluriel(victoires, "victoire")}` : "")
      : `Meilleure place : ${placeAffichee(meilleure.place)}`;
    const meds = podiums.map((l) => `<i class="med med-${l.v}"></i>`).join("");
    const meta = (c.lieu ? `À ${esc(c.lieu)}, ` : "") + pluriel(lignes.length, "résultat");
    const detail = detailJoueurs(lignes, q);
    return `<li class="comp${ouverte ? " ouverte" : ""}" data-id="${c.id}">`
      + `<h3 class="comp-tete"><button class="comp-btn" type="button" id="cb-${c.id}" aria-expanded="${ouverte}" aria-controls="cc-${c.id}">`
      + `<span class="comp-date"><span class="comp-jour">${c.d.getDate()}</span><span class="comp-mois">${esc(moisCourt.format(c.d))}<span class="vh"> ${c.d.getFullYear()}</span></span></span>`
      + `<span class="comp-nom"><span class="comp-titre">${esc(c.nom)}</span><span class="comp-meta">${meta}</span></span>`
      + `<span class="comp-resume">${meds ? `<span class="meds" aria-hidden="true">${meds}</span>` : ""}<span>${resume}</span></span>`
      + CHEVRON + `</button></h3>`
      + `<div class="comp-corps" id="cc-${c.id}" role="region" aria-labelledby="cb-${c.id}"${ouverte ? "" : " inert"}>`
      + `<div class="comp-int"><div class="comp-detail">${detail}</div></div></div></li>`;
  }

  function afficher() {
    const brut = recherche.value.trim();
    const q = sansAccent(brut);
    visibles = q
      ? comps.map((c) => ({ c, lignes: c.lignes.filter((l) => l.cle.includes(q)) })).filter((x) => x.lignes.length)
      : comps.map((c) => ({ c, lignes: c.lignes }));
    pages = Math.max(1, Math.ceil(visibles.length / PAR_PAGE));
    page = Math.min(page, pages - 1);
    const debut = page * PAR_PAGE;
    const tranche = visibles.slice(debut, debut + PAR_PAGE);

    let html = "", saisonCourante = null;
    tranche.forEach(({ c, lignes }) => {
      const s = saison(c.d);
      if (s !== saisonCourante) {
        if (saisonCourante) html += `</ol></section>`;
        saisonCourante = s;
        html += `<section class="res-saison" aria-labelledby="s-${s}"><div class="res-saison-tete"><h2 id="s-${s}">Saison ${s}</h2>`
          + (q ? "" : `<p>${texteBilan(bilans[s])}</p>`) + `</div><ol class="comps">`;
      }
      html += carte(c, lignes, q);
    });
    if (saisonCourante) html += `</ol></section>`;
    if (!html) {
      html = q
        ? `<p class="res-vide">Aucun résultat pour « ${esc(brut)} ». Vérifie l'orthographe du prénom ou efface la recherche.</p>`
        : `<p class="res-vide">Aucun résultat pour l'instant.</p>`;
    }
    liste.innerHTML = html;

    const nb = visibles.reduce((s, x) => s + x.lignes.length, 0);
    $("#res-compte").textContent = q
      ? (nb ? `${pluriel(nb, "résultat")} pour « ${brut} », dans ${pluriel(visibles.length, "compétition")}.` : "")
      : (pages > 1 ? `Compétitions ${debut + 1} à ${debut + tranche.length} sur ${visibles.length}` : "");

    pagers.forEach((el) => {
      el.hidden = pages < 2;
      const saisie = el.querySelector("input");
      saisie.max = pages;
      saisie.value = page + 1;
      el.querySelector(".pager-total").textContent = `/ ${pages}`;
      el.querySelector(".pager-total-vh").textContent = `sur ${pages}`;
      el.querySelector('[data-aller="premiere"]').disabled = page === 0;
      el.querySelector('[data-aller="prec"]').disabled = page === 0;
      el.querySelector('[data-aller="suiv"]').disabled = page >= pages - 1;
      el.querySelector('[data-aller="derniere"]').disabled = page >= pages - 1;
    });
    majBoutonTout();
  }

  /* ---------- Ouvrir et fermer ---------- */
  const toutOuvert = () => visibles.length > 0 && visibles.every(({ c }) => ouvertes.has(c.id));
  function majBoutonTout() {
    boutonTout.hidden = visibles.length < 2;
    boutonTout.textContent = toutOuvert() ? "Tout fermer" : "Tout ouvrir";
  }
  function basculer(li, ouvrir) {
    const id = li.dataset.id;
    if (ouvrir) ouvertes.add(id); else ouvertes.delete(id);
    li.classList.toggle("ouverte", ouvrir);
    li.querySelector(".comp-btn").setAttribute("aria-expanded", String(ouvrir));
    li.querySelector(".comp-corps").inert = !ouvrir;
  }
  liste.addEventListener("click", (ev) => {
    const b = ev.target.closest(".comp-btn");
    if (!b) return;
    const li = b.closest(".comp");
    basculer(li, !li.classList.contains("ouverte"));
    majBoutonTout();
  });
  boutonTout.addEventListener("click", () => {
    const ouvrir = !toutOuvert();
    visibles.forEach(({ c }) => { if (ouvrir) ouvertes.add(c.id); else ouvertes.delete(c.id); });
    liste.querySelectorAll(".comp").forEach((li) => basculer(li, ouvrir));
    majBoutonTout();
  });

  /* ---------- Recherche ---------- */
  recherche.addEventListener("input", () => {
    const q = sansAccent(recherche.value.trim());
    if (q && !avantRecherche) avantRecherche = new Set(ouvertes);
    if (q) ouvertes = new Set(comps.map((c) => c.id));
    else if (avantRecherche) { ouvertes = avantRecherche; avantRecherche = null; }
    page = 0;
    afficher();
  });
  recherche.closest("form")?.addEventListener("submit", (ev) => ev.preventDefault());

  afficher();
})();
