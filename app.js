// Ce fichier fait vivre la page. Il se lit de haut en bas :
//   1. la mémoire de la page   2. les petits outils
//   3. les cases               4. les barres
//   5. la courbe               6. les fiches pays
//   7. la présidentielle      8. le jeu
//   9. les mentions légales 10. le démarrage
{
  // ---------- 1. La mémoire de la page ----------
  let donnees;                          // tout le contenu de donnees.json
  let choisis = ["FR", "ES", "IT", "DE"]; // les pays affichés
  let theme = "travail";                // le thème des barres
  let indicateur = "chomage";           // l'indicateur de la courbe
  const ouverts = new Set();            // les volets ouverts dans les fiches pays

  // Les langues proposées. Pour en ajouter une : une ligne ici, et un fichier dans langues/
  const LANGUES = { fr: "Français", en: "English" };
  let langue = "fr";                    // la langue affichée : le français, sauf si le visiteur en choisit une autre
  let langueChoisie;                    // la langue choisie par le visiteur, dans le menu ou avec un lien …#en
  let historique, sourcesHistorique;    // les gouvernements d'il y a 5 et 10 ans, et leurs liens
  let fiches, sources;                  // les textes des fiches pays, et leurs liens
  let resultats2022;                    // les votes de 2022 par département
  let presidentielle, sourcesPresidentielle; // les candidats de 2027, leurs propositions et leurs liens
  let vue = "sujet";                    // propositions rangées par sujet ou par candidat
  let mots;                             // le contenu de langues/fr.json ou langues/en.json

  const METHODE_SMIC = "https://ec.europa.eu/eurostat/cache/metadata/en/earn_minw_esms.htm";

  // ---------- 2. Les petits outils ----------
  const $ = (id) => document.getElementById(id);

  // Fabrique une balise : el("p", { class: "source" }, "texte")
  function el(nom, attributs = {}, ...contenu) {
    const svg = ["line", "path", "circle", "text"].includes(nom);
    const e = svg ? document.createElementNS("http://www.w3.org/2000/svg", nom) : document.createElement(nom);
    for (const [cle, valeur] of Object.entries(attributs)) e.setAttribute(cle, valeur);
    e.append(...contenu);
    return e;
  }

  const nombre = (v, decimales) =>
    v.toLocaleString(mots.locale, { minimumFractionDigits: decimales, maximumFractionDigits: decimales });

  // Prend un texte dans la bonne langue et remplit ses trous : t("absent", { pays: "Italie" })
  const t = (cle, trous = {}) => mots.textes[cle].replace(/\{(\w+)\}/g, (_, nom) => trous[nom]);
  const majuscule = (texte) => texte[0].toUpperCase() + texte.slice(1);
  // Le navigateur connaît déjà le nom des pays dans toutes les langues
  const pays = (code) => new Intl.DisplayNames(mots.locale, { type: "region" }).of(code);
  const absence = (ind, code) => mots.absences[ind.id]?.[code] ?? t("pasDeChiffre");

  // "2026-10" devient "octobre 2026", "2026-Q2" devient "2e trimestre 2026"
  function dateLisible(d) {
    const [annee, reste] = d.split("-");
    if (!reste) return annee;
    const n = Number(reste.replace(/\D/g, ""));
    if (reste[0] === "Q") return `${mots.trimestres[n - 1]} ${annee}`;
    if (reste[0] === "S") return `${mots.semestres[n - 1]} ${annee}`;
    return new Date(annee, n - 1).toLocaleDateString(mots.locale, { month: "long", year: "numeric" });
  }

  // "2026-12-26" devient "26 décembre 2026"
  function jour(d) {
    const [a, m, j] = d.split("-").map(Number);
    return new Date(a, m - 1, j).toLocaleDateString(mots.locale, { dateStyle: "long" })
      .replace(/^1 (?=\D)/, langue === "fr" ? "1er " : "1 "); // « 1er juin » en français
  }

  const lire = async (fichier) => (await fetch(fichier)).json();

  // Place une date sur une échelle d'années : "2026-Q2" devient 2026,25
  function enAnnees(d) {
    const [annee, reste] = d.split("-");
    if (!reste) return Number(annee);
    const parAn = reste[0] === "Q" ? 4 : reste[0] === "S" ? 2 : 12;
    return Number(annee) + (Number(reste.replace(/\D/g, "")) - 1) / parAn;
  }

  function avecUnite(ind) {
    const { nom, unite } = mots.indicateurs[ind.id];
    return unite ? t("avecUnite", { nom, unite }) : nom;
  }
  const lienEurostat = (jeu) =>
    el("a", { href: `https://ec.europa.eu/eurostat/databrowser/view/${jeu}/default/table?lang=${mots.eurostat}` }, `Eurostat, ${jeu}`);
  // Le lien vers le tableau d'Eurostat, et vers la population quand le site a fait une division
  const lienSource = (ind) =>
    el("span", {}, lienEurostat(ind.jeu), ...(ind.pour ? [". " + t("calculSite") + " ", lienEurostat("demo_gind")] : []));

  // Garde les choix dans le navigateur du visiteur
  function retenir() {
    try { localStorage.setItem("comparateur", JSON.stringify({ choisis, theme, indicateur, langueChoisie })); } catch {}
  }

  // ---------- 3. Les cases à cocher des pays ----------
  function dessinerCases() {
    for (const code of donnees.pays) {
      const caseACocher = el("input", { type: "checkbox", id: "pays-" + code });
      caseACocher.addEventListener("change", () => {
        choisis = donnees.pays.filter((c) => $("pays-" + c).checked);
        toutRedessiner();
      });
      $("pays").append(el("label", { style: `--c:var(--${code})` }, caseACocher, el("span")));
    }
  }

  // Coche les pays choisis. Le dernier est bloqué : il faut toujours au moins un pays.
  function cocher() {
    for (const code of donnees.pays) {
      const c = $("pays-" + code);
      c.checked = choisis.includes(code);
      c.disabled = c.checked && choisis.length === 1;
    }
    $("dernier").textContent = choisis.length === 1 ? t("dernier") : "";
  }

  // ---------- 4. Les barres ----------
  function dessinerThemes() {
    $("themes").replaceChildren(...Object.entries(mots.themes).map(([code, nom]) => {
      const bouton = el("button", { type: "button", id: "theme-" + code, "aria-pressed": code === theme }, nom);
      bouton.addEventListener("click", () => {
        theme = code;
        toutRedessiner();
        $("theme-" + code).focus(); // les boutons viennent d'être refaits
      });
      return bouton;
    }));
  }

  // "p", "e"… sont les remarques d'Eurostat : provisoire, estimation…
  const remarques = (points) => Object.entries(mots.remarques)
    .map(([lettre, texte]) => [texte, points.filter((d) => d.point[2].includes(lettre)).map((d) => pays(d.code))])
    .filter(([, noms]) => noms.length)
    .map(([texte, noms]) => ", " + t("remarque", { remarque: texte, pays: noms.join(", ") })).join("");

  function dessinerBarres() {
    const montres = donnees.indicateurs.filter((ind) => theme === "tout" || ind.theme === theme);
    $("barres").replaceChildren(...montres.map((ind) => {
      const derniers = choisis.map((code) => ({ code, point: ind.series[code].at(-1) }));
      const presents = derniers.filter((d) => d.point);
      // L'échelle tient compte de tous les pays : elle ne bouge pas quand on en retire un
      const max = Math.max(...Object.values(ind.series).map((s) => s.at(-1)?.[1] ?? 0));
      const dates = [...new Set(presents.map((d) => d.point[0]))];

      const lignes = derniers.map(({ code, point }) => {
        const ligne = el("div", { class: "ligne", style: `--c:var(--${code})` }, el("span", {}, pays(code)));
        if (!point) {
          ligne.append(el("em", {}, majuscule(absence(ind, code))));
        } else {
          const largeur = Math.max(0, 100 * point[1] / max);
          ligne.append(el("div", { class: "piste" }, el("div", { style: `width:${largeur}%` })),
            el("strong", {}, nombre(point[1], ind.decimales)));
        }
        return ligne;
      });

      let quand = dates.length === 1
        ? dateLisible(dates[0])
        : presents.map((d) => `${pays(d.code)} ${dateLisible(d.point[0])}`).join(", ");
      quand += remarques(presents);
      return el("article", {}, el("h3", {}, avecUnite(ind)), el("p", {}, mots.indicateurs[ind.id].aide), ...lignes,
        el("p", { class: "source" }, quand ? majuscule(quand) + ". " : "", lienSource(ind),
          ...(ind.id === "smic" ? [". ", el("a", { href: METHODE_SMIC }, t("methode"))] : [])));
    }));
  }

  // ---------- 5. La courbe ----------
  let survol = null; // la date montrée du doigt ou à la souris

  function dessinerCourbe() {
    const ind = donnees.indicateurs.find((i) => i.id === indicateur);
    const svg = $("graphe"), L = svg.clientWidth, H = svg.clientHeight;
    const gauche = 46, droite = L - 12, haut = 12, bas = H - 28;
    const series = choisis.map((code) => ({ code, points: ind.series[code] })).filter((s) => s.points.length);
    const dates = [...new Set(series.flatMap((s) => s.points.map((p) => p[0])))].sort();
    svg.setAttribute("aria-label", t("courbe", { nom: avecUnite(ind) }));
    svg.replaceChildren();
    $("lecture").replaceChildren();
    $("tableau").replaceChildren();
    if (!dates.length) {
      $("note").replaceChildren(t("aucun") + " ", lienSource(ind));
      return;
    }

    // L'échelle verticale s'adapte aux valeurs, avec des graduations rondes
    const valeurs = series.flatMap((s) => s.points.map((p) => p[1]));
    let min = Math.min(...valeurs), max = Math.max(...valeurs);
    const brut = (max - min || 1) / 4, dix = 10 ** Math.floor(Math.log10(brut));
    const pas = [1, 2, 5, 10].map((m) => m * dix).find((p) => p >= brut);
    min = Math.floor(min / pas) * pas; max = Math.ceil(max / pas) * pas;
    const debut = enAnnees(dates[0]), fin = Math.max(enAnnees(dates.at(-1)), debut + 1);
    const x = (d) => gauche + (droite - gauche) * (enAnnees(d) - debut) / (fin - debut);
    const y = (v) => bas - (bas - haut) * (v - min) / (max - min);

    for (let v = min; v <= max + pas / 2; v += pas) {
      svg.append(el("line", { x1: gauche, x2: droite, y1: y(v), y2: y(v), stroke: "var(--trait)" }),
        el("text", { x: gauche - 8, y: y(v) + 4, "text-anchor": "end" }, nombre(v, pas < 0.1 ? 2 : pas < 1 ? 1 : 0)));
    }
    const saut = L < 560 ? 3 : 2;
    for (let a = Math.ceil(debut); a <= fin; a += saut) {
      svg.append(el("text", { x: Math.min(x(String(a)), droite - 14), y: H - 6, "text-anchor": "middle" }, String(a)));
    }

    const date = dates.includes(survol) ? survol : dates.at(-1);
    svg.append(el("line", { x1: x(date), x2: x(date), y1: haut, y2: bas, stroke: "var(--discret)" }));
    $("lecture").append(el("strong", {}, dateLisible(date)));
    for (const { code, points } of series) {
      const trace = points.map((p, i) => (i ? "L" : "M") + x(p[0]).toFixed(1) + " " + y(p[1]).toFixed(1)).join("");
      svg.append(el("path", { d: trace, fill: "none", stroke: `var(--${code})`, "stroke-width": 2, "stroke-linejoin": "round" }));
      const point = points.find((p) => p[0] === date);
      if (point) svg.append(el("circle", { cx: x(date), cy: y(point[1]), r: 5, fill: `var(--${code})`, stroke: "var(--fond)", "stroke-width": 2 }));
      $("lecture").append(el("span", { style: `--c:var(--${code})` },
        pays(code) + " ", el("strong", {}, point ? nombre(point[1], ind.decimales) : "–")));
    }

    // Le doigt ou la souris choisit la date la plus proche ; les flèches du clavier aussi
    svg.onpointermove = svg.onpointerdown = (e) => {
      const px = e.clientX - svg.getBoundingClientRect().left;
      const proche = dates.reduce((a, b) => (Math.abs(x(b) - px) < Math.abs(x(a) - px) ? b : a));
      if (proche !== date) { survol = proche; dessinerCourbe(); }
    };
    svg.onkeydown = (e) => {
      const sens = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
      const suivante = sens && dates[dates.indexOf(date) + sens];
      if (suivante) { e.preventDefault(); survol = suivante; dessinerCourbe(); }
    };

    const absents = choisis.filter((c) => !ind.series[c].length)
      .map((c) => t("absent", { pays: pays(c), raison: absence(ind, c) }) + " ");
    $("note").replaceChildren(`${avecUnite(ind)}. `, min !== 0 ? t("echelle") + " " : "", ...absents, lienSource(ind));

    $("tableau").append(el("tr", {}, el("th", {}, t("date")), ...series.map((s) => el("th", {}, pays(s.code)))),
      ...[...dates].reverse().map((d) => el("tr", {}, el("td", {}, dateLisible(d)),
        ...series.map((s) => { const p = s.points.find((q) => q[0] === d); return el("td", {}, p ? nombre(p[1], ind.decimales) : "–"); }))));
  }

  // ---------- 6. Les fiches pays ----------
  // L'adresse de la page dit quoi montrer : …#fiche-it ouvre la fiche de l'Italie
  const paysDeLaFiche = () => donnees.pays.find((code) => location.hash === "#fiche-" + code.toLowerCase());

  function dessinerMenu(actuel) {
    const lien = (adresse, ici, ...nom) => el("a", { href: adresse, ...(ici ? { "aria-current": "page" } : {}) }, ...nom);
    // Le drapeau est une balise <i> vide : sa classe (FR, ES…) lui donne ses couleurs dans style.css
    $("menu").replaceChildren(lien("#comparateur", !actuel && !surPresidentielle() && !surJeu() && !surMentions(), t("comparateur")),
      ...donnees.pays.map((code) => lien("#fiche-" + code.toLowerCase(), code === actuel, el("i", { class: code }), pays(code))));
    // La présidentielle a son propre bouton, séparé des pays
    $("election").textContent = presidentielle.titre;
    if (surPresidentielle() || surJeu()) $("election").setAttribute("aria-current", "page");
    else $("election").removeAttribute("aria-current");
  }

  // Les calculs des exemples : v est le chiffre du pays, le résultat remplit {a} dans langues/
  const surMille = (v) => ({ a: nombre(v * 10, 0) });
  const CALCULS = {
    chomage: surMille, jeunes: surMille, emploi: surMille, seniors: surMille, pauvrete: surMille, renouvelables: surMille,
    emploines: surMille, superieur: surMille, college: surMille, decrochage: surMille, maths: surMille,
    emploi20: surMille, insertion: surMille, surqualif: surMille,
    salaire30: (v) => ({ a: nombre(v * 35 * 52 / 12, 0) }),
    solde: (v) => ({ a: (v > 0 ? "+" : "") + nombre(v * 10, 0) }),
    smic: (v) => ({ a: nombre(v * 12, 0) }),
    ecart: (v) => ({ a: nombre(20 * (1 - v / 100), 2) }),
    vieactive: (v) => ({ a: nombre(20 + v, 1) }),
    inflation: (v) => ({ a: nombre(100 + v, 2) }),
    dette: (v) => ({ a: nombre(v, 2) }),
    habitants: (v) => ({ a: nombre(Number(v.toFixed(1)) * 1e6 / 80000, 0) }), // à partir du chiffre arrondi affiché
    pibtotal: (v) => ({ a: nombre(v / 365, 1) }),
    montantdette: (v) => ({ a: nombre(Math.round(v) * 1e9, 0) }),
    pensions: (v) => ({ a: nombre(v, 2) }),
    fecondite: (v) => ({ a: nombre(v * 100, 0) }),
    vie: (v, annee) => ({ a: String(Math.round(annee + v)) }),
    femmes: (v) => ({ a: nombre(v * 10, 0), b: nombre(1000 - Math.round(v * 10), 0) }),
    dependance: (v) => ({ a: nombre(100 / v, 1) }),
    gini: (v) => ({ a: nombre(2 * v / 100 * 2000, 0) }),
  };

  // Met un texte d'exemple en forme ; ne renvoie rien si le texte n'existe pas
  const exemple = (texte) => (texte ? [el("p", { class: "exemple" }, el("b", {}, t("exemple")), " ", texte)] : []);

  function exempleChiffre(ind, point) {
    const annee = point[0].slice(0, 4);
    const [, valeur, , personnes, habitants] = point; // les deux derniers n'existent que si le site a fait une division
    const trous = { v: nombre(valeur, ind.decimales), annee, ...CALCULS[ind.id]?.(valeur, Number(annee)) };
    if (habitants) Object.assign(trous, { n: nombre(personnes, 0), h: nombre(habitants, 0) });
    return exemple(mots.indicateurs[ind.id].exemple?.replace(/\{(\w+)\}/g, (_, nom) => trous[nom]));
  }

  // Une liste de sources, sous forme de liens
  const liens = (liste) => liste.flatMap(([titre, adresse], i) => [i ? ", " : " ", el("a", { href: adresse }, titre)]);

  // Un volet s'ouvre et se ferme : un titre et un résumé toujours visibles, puis le contenu.
  // Le navigateur sait déjà le faire avec les balises <details> et <summary>.
  function volet(id, titre, resume, ...contenu) {
    const v = el("details", { class: "volet" },
      el("summary", {}, el("h3", {}, titre), el("span", { class: "resume" }, ...resume)),
      el("div", { class: "contenu" }, ...contenu));
    v.open = ouverts.has(id); // un volet ouvert le reste quand on change de pays : pratique pour comparer
    v.addEventListener("toggle", () => {
      if (v.open) ouverts.add(id); else ouverts.delete(id);
      nommerBouton();
    });
    return v;
  }

  // Le bouton « Tout ouvrir » devient « Tout fermer » quand tout est ouvert
  const volets = () => [...$("fiche").querySelectorAll("details")];
  const nommerBouton = () => { if ($("tout")) $("tout").textContent = t(volets().every((v) => v.open) ? "toutFermer" : "toutOuvrir"); };
  function toutBasculer() {
    const ouvrir = !volets().every((v) => v.open);
    for (const v of volets()) v.open = ouvrir;
  }

  // Une ligne « question, réponse »
  const ligne = (cle, ...reponse) => el("div", {}, el("dt", {}, mots.rubriques[cle]), el("dd", {}, ...reponse));
  const notes = (...contenu) => el("p", { class: "sources" }, ...contenu);

  function voletGouvernement(code) {
    const { chef, ...reste } = fiches[code].gouvernement;
    return volet("gouvernement", t("gouvernement"), [chef],
      el("dl", {}, ...Object.entries(reste).map(([cle, texte]) => ligne(cle, texte))),
      notes(t("verifie", { date: jour(sources.verifie) }) + " " + t("sources"), ...liens(sources[code].gouvernement)));
  }

  // La retraite, rangée en trois questions
  const GROUPES = { quand: ["age", "evolution", "tot", "change"], cotiser: ["qui", "salarie", "employeur"], pension: ["calcul", "duree"] };

  function voletRetraite(code) {
    const { retraite, exemples } = fiches[code];
    return volet("retraite", t("retraite"), [retraite.bref],
      ...Object.entries(GROUPES).flatMap(([groupe, cles]) => [el("h4", {}, mots.groupes[groupe]),
        el("dl", {}, ...cles.map((cle) => ligne(cle, retraite[cle], ...exemple(exemples[cle]))))]),
      notes(t("exemplesNote") + " " + t("verifie", { date: jour(sources.verifie) }) + " " + t("sources"), ...liens(sources[code].retraite)));
  }

  // Un ancien gouvernement : qui, quand, puis ses lois dans l'ordre des dates. Chaque loi s'ouvre à son tour.
  function voletAncien(code, { repere, debut, fin, sources: origine, lois }) {
    const textes = historique[code][repere];
    const ilYA = Math.round(enAnnees(donnees.maj.slice(0, 7)) - enAnnees(repere));
    return volet(repere, t("ilYA", { n: ilYA }), [t("chefEtDate", { chef: textes.chef, date: dateLisible(repere) })],
      el("dl", {},
        ligne("mandat", t("duAu", { debut: jour(debut), fin: jour(fin) }) + " " + textes.fin),
        ligne("partis", textes.partis),
        ligne("etat", textes.etat)),
      notes(t("sources"), ...liens(origine)),
      el("h4", {}, t("lois")),
      ...lois.map((loi) => el("details", { class: "loi" },
        el("summary", {}, el("span", {}, jour(loi.date)), el("strong", {}, textes.lois[loi.id].nom)),
        el("p", {}, textes.lois[loi.id].texte), notes(t("sources"), ...liens(loi.sources)))),
      notes(t("historiqueNote") + " " + t("verifie", { date: jour(sourcesHistorique.verifie) })));
  }

  const remarquesSeules = (point) => Object.entries(mots.remarques)
    .filter(([lettre]) => point[2].includes(lettre)).map(([, texte]) => ", " + texte).join("");

  // Un chiffre du pays : la valeur, son nom, sa date, sa source et un exemple
  function chiffre(code, ind) {
    const point = ind.series[code].at(-1);
    const valeur = point
      ? el("dd", {}, nombre(point[1], ind.decimales), el("small", {}, dateLisible(point[0]) + remarquesSeules(point), ". ", lienSource(ind)), ...exempleChiffre(ind, point))
      : el("dd", { class: "texte" }, majuscule(absence(ind, code)), el("small", {}, lienSource(ind)));
    return el("div", {}, valeur, el("dt", {}, avecUnite(ind)));
  }

  // Les chiffres qu'on voit sans ouvrir le thème
  const VITRINE = ["chomage", "emploi", "superieur", "salaire30", "pibtotal", "inflation", "dette", "montantdette", "habitants", "age", "vie", "nes", "etrangers", "retraites", "pensions", "pauvrete", "foyer"];

  // « 8,3 % » en français, « 8.3% » en anglais ; « 13,83 € par heure », « €13.83 per hour »
  function valeurAvecUnite(ind, valeur) {
    const { unite } = mots.indicateurs[ind.id];
    const chiffres = nombre(valeur, ind.decimales);
    if (mots.euroDevant && unite.startsWith("€")) return "€" + chiffres + unite.slice(1);
    return chiffres + (unite.startsWith("%") ? mots.pourcent : "\u00a0") + unite;
  }

  function voletTheme(code, [id, nom]) {
    const siens = donnees.indicateurs.filter((ind) => ind.theme === id);
    const resume = siens.filter((ind) => VITRINE.includes(ind.id) && ind.series[code].length).map((ind) =>
      el("span", {}, mots.indicateurs[ind.id].nom + " ", el("b", {}, valeurAvecUnite(ind, ind.series[code].at(-1)[1]))));
    const note = mots.notesThemes[id];
    return volet(id, nom, resume, ...(note ? [notes(note)] : []), el("dl", { class: "chiffres" }, ...siens.map((ind) => chiffre(code, ind))));
  }

  function dessinerFiche(code) {
    const bouton = el("button", { type: "button", id: "tout" });
    bouton.addEventListener("click", toutBasculer);
    const themes = Object.entries(mots.themes).filter(([id]) => id !== "tout");
    $("fiche").replaceChildren(
      el("section", { class: "bande" },
        el("div", { class: "outils" }, el("p", {}, t("ficheConsigne")), bouton),
        ...(code === "FR" ? [el("p", { class: "renvoi" }, el("a", { href: "#presidentielle" }, presidentielle.lien))] : []),
        el("h2", {}, t("politique")),
        voletGouvernement(code),
        ...sourcesHistorique[code].toReversed().map((ancien) => voletAncien(code, ancien)), // le plus récent d'abord
        voletRetraite(code)),
      el("section", { class: "bande" }, el("h2", {}, t("ficheChiffres")), ...themes.map((theme) => voletTheme(code, theme))));
    nommerBouton();
  }

  // L'encart de l'accueil vers la présidentielle. Il disparaît tout seul le lendemain du second tour.
  // Pour le retirer avant : enlève cette fonction, son appel dans afficher() et la balise <aside> d'index.html
  function dessinerEncart(surAccueil) {
    const { tours, sujets, candidats } = sourcesPresidentielle, e = presidentielle.encart;
    const [annee, mois, j] = tours[1].split("-").map(Number);
    $("encart").hidden = !surAccueil || new Date() >= new Date(annee, mois - 1, j + 1);
    $("encart").replaceChildren(
      el("div", {},
        el("h2", { id: "t-encart" }, e.titre),
        el("p", {}, el("strong", {}, remplir(e.date, { tour1: jour(tours[0]), tour2: jour(tours[1]) })), " ",
          remplir(e.texte, { n: candidats.filter((c) => c.positions).length, sujets: sujets.length }))),
      el("div", { class: "actions" },
        el("a", { class: "principal", href: "#presidentielle" }, e.programmes),
        el("a", { href: "#jeu" }, e.jeu)));
  }

  // Montre le comparateur, une fiche ou la présidentielle, selon l'adresse
  function afficher() {
    const code = paysDeLaFiche(), election = surPresidentielle(), jeu = surJeu(), mentions = surMentions();
    const nom = election ? presidentielle.titre : jeu ? presidentielle.jeu.titre : mentions ? t("mentions") : code && pays(code);
    dessinerMenu(code);
    $("comparateur").hidden = $("intro").hidden = Boolean(nom);
    $("fiche").hidden = !nom;
    dessinerEncart(!nom);
    $("titre").replaceChildren(...(nom ? [...(mentions ? [] : [el("i", { class: code ?? "FR" })]), nom] : [t("titre")]));
    document.title = nom ? `${nom} – ${t("titre")}` : t("titre");
    if (election) dessinerPresidentielle();
    else if (jeu) dessinerJeu();
    else if (mentions) dessinerMentions();
    else if (code) dessinerFiche(code);
    else toutRedessiner();
  }

  // ---------- 7. La présidentielle ----------
  const surPresidentielle = () => location.hash === "#presidentielle";
  const remplir = (texte, trous) => texte.replace(/\{(\w+)\}/g, (_, nom) => trous[nom]);
  // "2026-03" devient "mars 2026", "2026-05-22" devient "22 mai 2026"
  const annonce = (d) => (d.length === 7 ? dateLisible(d) : jour(d));

  // Le parti accompagne toujours le nom
  const parti = (c) => c.parti ?? presidentielle.sansParti;
  const nomEtParti = (c) => [c.nom, el("small", {}, parti(c))];

  // Une ligne : à gauche le sujet ou le candidat, à droite ce qu'il propose et les liens
  function proposition(candidat, sujet, ...titre) {
    const texte = presidentielle.positions[candidat.id][sujet];
    return el("div", {}, el("dt", {}, ...titre), texte
      ? el("dd", {}, texte, el("small", {}, t("sources"), ...liens(candidat.positions[sujet])))
      : el("dd", { class: "vide" }, remplir(presidentielle.vide, { date: jour(sourcesPresidentielle.verifie) })));
  }

  // Les sondages : une ligne par candidat, une colonne par institut
  function dessinerSondages() {
    const p = presidentielle.sondages, { candidats, derniersSondages } = sourcesPresidentielle;
    const personne = (id) => candidats.find((c) => c.id === id);
    const court = new Intl.DateTimeFormat(mots.locale, { day: "numeric", month: "short" });
    const enDate = (d) => new Date(...d.split("-").map((n, i) => n - (i === 1)));
    const et = new Intl.ListFormat(mots.locale); // écrit « M6, RTL et L’Express »
    // L'ordre des lignes : celui du sondage le plus récent, puis les noms qu'il n'a pas testés.
    // Une personne qui s'est retirée n'est plus dans « candidats » : elle n'a pas de ligne
    const ids = [...new Set(derniersSondages.flatMap((s) => Object.keys(s.scores)))].filter(personne);
    const debut = derniersSondages.map((s) => s.debut).sort()[0], fin = derniersSondages.map((s) => s.fin).sort().at(-1);
    return volet("sondages", p.titre, [remplir(p.resume, { n: derniersSondages.length, debut: jour(debut), fin: jour(fin) })], notes(p.regle),
      el("div", { class: "defile" }, el("table", { class: "sondages" },
        el("tr", {}, el("th", {}, p.candidat), ...derniersSondages.map((s) =>
          el("th", {}, s.institut, el("small", {}, court.formatRange(enDate(s.debut), enDate(s.fin)))))),
        ...ids.map((id) => el("tr", {}, el("td", {}, ...nomEtParti(personne(id))), ...derniersSondages.map((s) =>
          el("td", {}, id in s.scores ? nombre(s.scores[id], s.scores[id] % 1 ? 1 : 0) : "–")))))),
      notes(p.prudence),
      el("h4", {}, p.qui), el("dl", {}, ...derniersSondages.map((s) => el("div", {}, el("dt", {}, s.institut),
        el("dd", {}, remplir(p.detail, { debut: jour(s.debut), fin: jour(s.fin), pour: et.format(s.pour), n: nombre(s.inscrits, 0) }) + " ",
          el("a", { href: s.notice }, p.notice))))));
  }

  // Les cartes : les résultats de 2022 par département, ou le sondage par grande zone
  let vueCarte = "2022";

  function dessinerCartes() {
    const p = presidentielle.carte;
    const boutons = Object.entries(p.vues).map(([id, nom]) => {
      const b = el("button", { type: "button", id: "carte-" + id, "aria-pressed": id === vueCarte }, nom);
      b.addEventListener("click", () => { vueCarte = id; dessinerPresidentielle(); $("carte-" + id).focus(); });
      return b;
    });
    return volet("carte", p.titre, [p.resume], el("div", { class: "vues", role: "group" }, ...boutons),
      ...(vueCarte === "2022" ? carte2022() : carteSondage()));
  }

  // Une image SVG vide ; el() ne sait fabriquer que ce qui va dedans
  function dessin(boite, attributs = {}) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    for (const [cle, valeur] of Object.entries({ viewBox: boite, role: "img", ...attributs })) svg.setAttribute(cle, valeur);
    return svg;
  }

  // 2022 : on choisit quoi montrer (qui est en tête, un candidat, l'abstention) et où
  let mesure = "t1 tete", lieu = "FR";
  // Une couleur fixe pour chacun de ceux qui sont arrivés en tête quelque part
  const EN_TETE = { "Emmanuel Macron": "var(--FR)", "Marine Le Pen": "var(--ES)", "Jean-Luc Mélenchon": "var(--IT)" };

  function carte2022() {
    const p = presidentielle.carte.v2022, { candidats, departements, petits, dates, liens: origine } = resultats2022;
    const somme = (liste) => liste.reduce((a, b) => a + b, 0);
    const pourcent = (v) => nombre(v, 1) + mots.pourcent + "%";
    // La France entière : l'addition de tous les départements et territoires
    const total = (tour) => ({
      inscrits: somme(departements.map((d) => d[tour].inscrits)),
      abstentions: somme(departements.map((d) => d[tour].abstentions)),
      voix: candidats[tour].map((_, i) => somme(departements.map((d) => d[tour].voix[i]))),
    });
    const france = { code: "FR", nom: p.france, t1: total("t1"), t2: total("t2") };

    // Le chiffre d'un lieu : la part des voix d'un candidat, ou l'abstention
    const valeur = (d, tour, quoi) => quoi === "abstention"
      ? 100 * d[tour].abstentions / d[tour].inscrits
      : 100 * d[tour].voix[quoi] / somme(d[tour].voix);
    const premier = (d, tour) => candidats[tour][d[tour].voix.indexOf(Math.max(...d[tour].voix))][0];

    const svg = dessin("-5 -5 626 596"), legende = el("div", { class: "legende" }), ailleurs = el("div", { class: "ailleurs" });
    const detail = el("div", { class: "detail", "aria-live": "polite" }), tableau = el("table", {});

    // Range les départements en cinq groupes de même taille, du plus bas au plus haut
    function teintes(tour, quoi) {
      const valeurs = departements.map((d) => valeur(d, tour, quoi)).sort((a, b) => a - b);
      const debuts = [0, 1, 2, 3, 4].map((i) => Math.round(i * valeurs.length / 5));
      const bornes = debuts.map((debut, i) => [valeurs[debut], valeurs[(debuts[i + 1] ?? valeurs.length) - 1]]);
      return { bornes, couleur: (d) => `var(--t${bornes.findLastIndex(([bas]) => valeur(d, tour, quoi) >= bas) + 1})` };
    }

    function redessiner() {
      const [tour, quoi] = mesure.split(" "), tete = quoi === "tete";
      const { bornes, couleur } = tete ? { couleur: (d) => EN_TETE[premier(d, tour)] } : teintes(tour, quoi);
      const texte = (d) => tete ? `${premier(d, tour)} ${pourcent(Math.max(...candidats[tour].map((_, i) => valeur(d, tour, i))))}` : pourcent(valeur(d, tour, quoi));
      const choisir = (d) => { lieu = d.code; choixLieu.value = lieu; redessiner(); };

      const forme = (d) => {
        const f = el("path", { d: d.trace, style: "fill:" + couleur(d), ...(d.code === lieu ? { class: "ici" } : {}) });
        const bulle = document.createElementNS("http://www.w3.org/2000/svg", "title"); // s'affiche quand la souris s'arrête
        bulle.textContent = `${d.nom} : ${texte(d)}`;
        f.append(bulle);
        f.addEventListener("click", () => choisir(d));
        return f;
      };
      // Le lieu choisi est dessiné en dernier, pour que son contour passe par-dessus ses voisins
      const enDernier = (a, b) => (a.code === lieu) - (b.code === lieu);
      const metropole = departements.filter((d) => d.trace).sort(enDernier);
      const loupe = dessin("303.5 133.5 21 21.5", { x: 8, y: 440, width: 118, height: 121, role: "presentation" });
      loupe.append(...metropole.filter((d) => petits.includes(d.code)).map(forme));
      svg.replaceChildren(...metropole.map(forme), loupe, el("text", { x: 0, y: 580 }, p.loupe));
      svg.setAttribute("aria-label", choixMesure.selectedOptions[0].textContent + ". " + p.astuce);

      ailleurs.replaceChildren(el("p", {}, p.ailleurs), ...departements.filter((d) => !d.trace).map((d) => {
        const b = el("button", { type: "button", "aria-pressed": d.code === lieu }, el("i", { style: "background:" + couleur(d) }), d.nom);
        b.addEventListener("click", () => choisir(d));
        return b;
      }));

      // La légende : les noms en tête et leur nombre de départements, ou les cinq teintes
      const cle = (fond, ...contenu) => el("span", {}, el("i", { style: "background:" + fond }), ...contenu);
      legende.replaceChildren(...(tete
        ? Object.entries(EN_TETE).map(([nom, fond]) => [nom, fond, departements.filter((d) => premier(d, tour) === nom).length])
          .filter(([, , n]) => n).map(([nom, fond, n]) => cle(fond, el("b", {}, nom), " " + remplir(p.legendeTete, { n }))).concat(el("p", {}, p.couleurs))
        : [...bornes.map(([a, b], i) => cle(`var(--t${i + 1})`, remplir(p.de, { a: nombre(a, 1), b: pourcent(b) }))), el("p", {}, p.legendeTeinte)]));

      // Le détail du lieu choisi : une barre par candidat, du plus haut au plus bas
      const ici = [france, ...departements].find((d) => d.code === lieu);
      const scores = candidats[tour].map(([nom, sonParti], i) => ({ nom, sonParti, v: valeur(ici, tour, i) })).sort((a, b) => b.v - a.v);
      detail.replaceChildren(el("h4", {}, `${ici.nom} · ${remplir(p.tours[tour], { date: jour(dates[tour]) })}`),
        ...scores.map(({ nom, sonParti, v }) => el("div", { class: "barre" }, el("span", {}, nom, el("small", {}, sonParti)),
          el("div", { class: "piste" }, el("div", { style: `width:${100 * v / scores[0].v}%` })), el("strong", {}, pourcent(v)))),
        notes(remplir(p.participation, { a: pourcent(valeur(ici, tour, "abstention")), n: nombre(ici[tour].inscrits, 0) })));

      tableau.replaceChildren(el("tr", {}, el("th", {}, p.lieuColonne), el("th", {}, choixMesure.selectedOptions[0].textContent)),
        ...[france, ...departements].map((d) => el("tr", {}, el("td", {}, d.nom), el("td", {}, texte(d)))));
    }

    const choixMesure = el("select", { id: "mesure" }, ...["t1", "t2"].map((tour) =>
      el("optgroup", { label: remplir(p.tours[tour], { date: jour(dates[tour]) }) },
        el("option", { value: tour + " tete" }, p.tete),
        ...candidats[tour].map(([nom, sonParti], i) => el("option", { value: `${tour} ${i}` }, `${nom} (${sonParti})`)),
        el("option", { value: tour + " abstention" }, p.abstention))));
    choixMesure.value = mesure;
    choixMesure.addEventListener("change", () => { mesure = choixMesure.value; redessiner(); });
    const choixLieu = el("select", { id: "lieu" }, ...[france, ...departements].map((d) =>
      el("option", { value: d.code }, d.trace ? `${d.code} ${d.nom}` : d.nom)));
    choixLieu.value = lieu;
    choixLieu.addEventListener("change", () => { lieu = choixLieu.value; redessiner(); });
    redessiner();

    return [notes(p.regle),
      el("div", { class: "reglages" },
        el("div", {}, el("label", { for: "mesure" }, p.montrer), choixMesure),
        el("div", {}, el("label", { for: "lieu" }, p.lieu), choixLieu)),
      el("div", { class: "carte vote" }, el("div", {}, legende, svg, notes(p.astuce)), detail),
      ailleurs,
      el("details", { class: "loi" }, el("summary", {}, el("strong", {}, p.tableau)), el("div", { class: "defile" }, tableau)),
      notes(p.partis + " " + p.calcul + " " + t("sources"), ...liens(origine), ". " + presidentielle.carte.fond, ...liens([sourcesPresidentielle.carte.fond]), ".")];
  }

  // Le sondage : un rond par grande zone. On choisit un candidat, les ronds changent de taille.
  let surLaCarte; // le candidat montré ; au départ, le premier de la liste

  function carteSondage() {
    const p = presidentielle.carte, { candidats, carte } = sourcesPresidentielle;
    const ids = Object.keys(carte.scores), zones = Object.entries(carte.zones);
    const personne = (id) => candidats.find((c) => c.id === id);
    const pourcent = (v) => v + mots.pourcent + "%";
    surLaCarte ??= ids[0];

    const svg = dessin("-5 -5 626 596");
    const total = el("p", { class: "total" });
    function colorier() {
      const scores = carte.scores[surLaCarte];
      total.replaceChildren(p.france + " ", el("b", {}, pourcent(scores.france)));
      svg.setAttribute("aria-label", personne(surLaCarte).nom + ". " + zones.map(([z]) => `${p.zones[z]} ${pourcent(scores[z])}`).join(", "));
      svg.replaceChildren(el("path", { d: carte.contour }), ...zones.flatMap(([z, { x, y }]) => {
        const rayon = 7.5 * Math.sqrt(scores[z]); // la surface du rond suit le score, d'où la racine carrée
        return [el("circle", { cx: x, cy: y, r: rayon }),
          el("text", { x, y: y + rayon + 26, class: "valeur" }, pourcent(scores[z])),
          el("text", { x, y: y + rayon + 46 }, p.zones[z])];
      }));
    }

    const choix = el("select", { id: "candidat-carte" }, ...ids.map((id) =>
      el("option", { value: id }, `${personne(id).nom} (${parti(personne(id))})`)));
    choix.value = surLaCarte;
    choix.addEventListener("change", () => { surLaCarte = choix.value; colorier(); });
    colorier();

    const bases = zones.map(([z, { base }]) => remplir(p.base, { zone: p.zones[z], n: base })).join(", ");
    return [notes(remplir(p.resumeSondage, { institut: carte.institut, debut: jour(carte.debut), fin: jour(carte.fin) }) + ". " + p.regle),
      el("div", { class: "carte" }, el("div", {}, el("label", { for: "candidat-carte" }, p.choisir), choix, total), svg),
      notes(remplir(p.prudence, { bases })),
      el("h4", {}, p.tableau),
      el("div", { class: "defile" }, el("table", { class: "sondages" },
        el("tr", {}, el("th", {}, presidentielle.sondages.candidat), el("th", {}, p.france), ...zones.map(([z]) => el("th", {}, p.zones[z]))),
        ...ids.map((id) => el("tr", {}, el("td", {}, ...nomEtParti(personne(id))),
          ...["france", ...zones.map(([z]) => z)].map((z) => el("td", {}, String(carte.scores[id][z]))))))),
      notes(p.limites + " " + p.projection, ...liens([carte.projection]), "."),
      notes(t("sources"), ...liens(carte.liens), ". " + p.fond, ...liens([carte.fond]), ".")];
  }

  // Les candidats déclarés, de l'extrême gauche à l'extrême droite, puis par parti
  function dessinerCandidats(date) {
    const p = presidentielle, { candidats, orientations, classement, liste } = sourcesPresidentielle;
    const groupes = orientations.map((o) => [p.orientations[o], candidats.filter((c) => c.orientation === o)
      .sort((a, b) => !a.parti - !b.parti || parti(a).localeCompare(parti(b), "fr"))]); // sans parti : à la fin
    return volet("candidats", `${p.liste} (${candidats.length})`,
      groupes.map(([nom, membres]) => el("span", {}, nom + " ", el("b", {}, String(membres.length)))),
      notes(p.classement + " " + t("sources"), ...liens(classement)),
      ...groupes.flatMap(([nom, membres]) => [el("h4", {}, nom), el("table", { class: "candidats" },
        el("tr", {}, ...p.colonnes.map((c) => el("th", {}, c))),
        ...membres.map((c) => el("tr", {}, el("td", {}, parti(c)),
          el("td", {}, c.nom, ...(p.notes[c.id] ? [el("small", {}, p.notes[c.id])] : [])), el("td", {}, annonce(c.date)))))]),
      notes(p.listeNote + " " + date + " " + t("sources"), ...liens(liste)));
  }

  function dessinerPresidentielle() {
    const p = presidentielle, { candidats, orientations, sujets, tours, verifie } = sourcesPresidentielle;
    const detailles = candidats.filter((c) => c.positions);
    const date = t("verifie", { date: jour(verifie) });
    const bouton = el("button", { type: "button", id: "tout" });
    bouton.addEventListener("click", toutBasculer);

    // Les deux boutons « Par sujet » et « Par candidat » rangent les mêmes textes autrement
    const vues = Object.entries(p.vues).map(([id, nom]) => {
      const b = el("button", { type: "button", id: "vue-" + id, "aria-pressed": id === vue }, nom);
      b.addEventListener("click", () => { vue = id; dessinerPresidentielle(); $("vue-" + id).focus(); });
      return b;
    });
    // Les candidats sont rangés de l'extrême gauche à l'extrême droite, puis par ordre alphabétique
    const groupes = orientations.map((o) => [p.orientations[o], detailles.filter((c) => c.orientation === o)]).filter(([, membres]) => membres.length);
    const parCandidat = () => groupes.flatMap(([nom, membres]) => [el("h3", { class: "groupe" }, nom),
      ...membres.map((c) => volet("candidat-" + c.id, c.nom, [parti(c)],
        ...(p.notes[c.id] ? [notes(p.notes[c.id])] : []),
        el("dl", {}, ...sujets.map((s) => proposition(c, s, p.sujets[s])))))]);
    const parSujet = () => sujets.map((s) => volet("sujet-" + s, p.sujets[s],
      [remplir(p.compteCandidats, { n: detailles.length })], // les mêmes dans chaque sujet, même sans position trouvée
      ...groupes.flatMap(([nom, membres]) => [el("h4", {}, nom),
        el("dl", {}, ...membres.map((c) => proposition(c, s, ...nomEtParti(c))))])));

    $("fiche").replaceChildren(
      el("section", { class: "bande" },
        el("p", { class: "chapeau" }, remplir(p.intro, { tour1: jour(tours[0]), tour2: jour(tours[1]) })),
        notes(p.officiel + " " + t("sources"), ...liens(sourcesPresidentielle.dates)),
        el("p", { class: "renvoi suite" }, el("a", { class: "principal", href: "#jeu" }, p.jeu.lien)),
        el("div", { class: "outils suite" }, el("p", {}, t("ficheConsigne")), bouton),
        dessinerCandidats(date),
        dessinerSondages(),
        dessinerCartes()),
      el("section", { class: "bande" },
        el("h2", {}, p.propositions),
        el("p", { class: "chapeau" }, remplir(p.pourquoi, { n: detailles.length, total: candidats.length })),
        notes(p.regle + " " + p.swipe + " " + date + " " + t("sources"), ...liens(sourcesPresidentielle.sondages)),
        el("div", { class: "vues suite", role: "group" }, ...vues),
        ...(vue === "sujet" ? parSujet() : parCandidat()),
        ...(vue === "sujet" ? [] : [el("h3", { class: "groupe" }, p.aide)]),
        volet("lexique", p.lexique, [p.lexiqueResume],
          el("dl", {}, ...p.mots.map(([mot, sens, source]) => el("div", {}, el("dt", {}, mot), // la source est facultative
            el("dd", {}, sens, ...(source ? [el("small", {}, t("sources"), ...liens([source]))] : []))))))));
    nommerBouton();
  }

  // ---------- 8. Le jeu ----------
  // Rien n'est enregistré : les réponses vivent dans cette variable et disparaissent avec la page
  let partie = null; // { ordre: les choix mélangés, reponses: ce que le visiteur a répondu, numero: la question affichée }
  const MINIMUM = 5; // le nombre de réponses qu'il faut pour voir un résultat
  const surJeu = () => location.hash === "#jeu";

  // Mélange une liste, pour que la place d'une réponse ne donne pas d'indice
  function melanger(liste) {
    const copie = [...liste];
    for (let i = copie.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copie[i], copie[j]] = [copie[j], copie[i]];
    }
    return copie;
  }

  function boutonJeu(texte, action, classe = "") {
    const b = el("button", { type: "button", class: classe }, texte);
    b.addEventListener("click", action);
    return b;
  }

  function nouvellePartie() {
    partie = { numero: 0, reponses: {}, ordre: Object.fromEntries(sourcesPresidentielle.jeu.map((q) => [q.id, melanger(q.choix)])) };
    suiteDuJeu();
  }

  // Redessine le jeu et place le lecteur d'écran sur le nouveau titre
  function suiteDuJeu() {
    dessinerJeu();
    $("fiche").querySelector("h2")?.focus();
    scrollTo(0, 0);
  }

  // Le calcul, identique pour tous : points obtenus divisés par positions connues
  function calculer(reponses) {
    const { candidats, jeu } = sourcesPresidentielle;
    const repondues = jeu.filter((q) => reponses[q.id]);
    return candidats.filter((c) => c.positions).map((c) => {
      const connues = repondues.filter((q) => q.positions[c.id]);
      const ok = connues.filter((q) => q.positions[c.id].choix === reponses[q.id]).length;
      return { candidat: c, connues, ok, part: connues.length ? ok / connues.length : 0, comparable: connues.length * 2 >= repondues.length };
    }).sort((a, b) => b.part - a.part); // à égalité, l'ordre alphabétique de la liste est gardé
  }

  function dessinerQuestion() {
    const j = presidentielle.jeu, { jeu } = sourcesPresidentielle, q = jeu[partie.numero], textes = j.questions[q.id];
    const repondre = (choix) => { partie.reponses[q.id] = choix; partie.numero++; suiteDuJeu(); };
    return [
      el("p", { class: "etape" }, remplir(j.numero, { n: partie.numero + 1, total: jeu.length }) + " · " + presidentielle.sujets[q.sujet]),
      el("progress", { max: jeu.length, value: partie.numero, "aria-hidden": "true" }),
      el("h2", { tabindex: "-1" }, textes.question),
      el("div", { class: "choix" }, ...partie.ordre[q.id].map((c) => {
        const b = boutonJeu(textes.choix[c], () => repondre(c));
        b.setAttribute("aria-pressed", partie.reponses[q.id] === c);
        return b;
      })),
      el("div", { class: "vues" }, ...(partie.numero ? [boutonJeu(j.retour, () => { partie.numero--; suiteDuJeu(); })] : []),
        boutonJeu(j.passer, () => repondre(undefined))),
    ];
  }

  function dessinerResultat() {
    const j = presidentielle.jeu, { reponses } = partie;
    const total = Object.values(reponses).filter(Boolean).length;
    const actions = el("div", { class: "vues" }, boutonJeu(j.recommencer, nouvellePartie), el("a", { href: "#presidentielle" }, j.propositions));
    if (total < MINIMUM) return [el("h2", { tabindex: "-1" }, remplir(j.minimum, { n: MINIMUM })), actions];

    const resultats = calculer(reponses);
    const compares = resultats.filter((r) => r.comparable), ecartes = resultats.filter((r) => !r.comparable);
    const seuil = compares[2]?.part ?? 0; // les trois premiers, et ceux qui sont à égalité avec le troisième
    const estEnTete = (r) => r.part >= seuil && r.ok > 0;

    const carte = ({ candidat: c, connues, ok, part }) => volet("jeu-" + c.id, c.nom,
      [el("span", { class: "score" }, el("b", {}, remplir(j.score, { p: Math.round(part * 100) })), el("i", { style: `--p:${part * 100}%` })),
        parti(c), remplir(new Intl.PluralRules(mots.locale).select(ok) === "one" ? j.detailUn : j.detail, { ok, connues: connues.length })].map((x) => (typeof x === "string" ? el("span", {}, x) : x)),
      el("dl", {}, ...connues.map((q) => {
        const sien = q.positions[c.id], { question, choix } = j.questions[q.id], pareil = sien.choix === reponses[q.id];
        return el("div", {}, el("dt", {}, question), el("dd", {}, el("b", {}, pareil ? j.identique : j.different), el("br"),
          j.saPosition + choix[sien.choix], ...(pareil ? [] : [el("br"), j.taReponse + choix[reponses[q.id]]]),
          el("small", {}, t("sources"), ...liens(sien.sources ?? c.positions[q.sujet]))));
      })));
    const enTete = compares.filter(estEnTete), autres = compares.filter((r) => !estEnTete(r));
    return [
      el("h2", { tabindex: "-1" }, j.resultat), notes(remplir(j.avertissement, { n: total })), ...enTete.map(carte),
      ...(autres.length ? [el("h2", { class: "suite" }, j.suite), ...autres.map(carte)] : []),
      ...(ecartes.length ? [notes(remplir(j.tropPeu, { noms: ecartes.map((r) => r.candidat.nom).join(", ") }))] : []),
      notes(j.regle + " " + j.prive), actions,
    ];
  }

  function dessinerJeu() {
    const j = presidentielle.jeu, { jeu } = sourcesPresidentielle;
    const contenu = !partie
      ? [el("p", { class: "chapeau" }, remplir(j.intro, { n: jeu.length })), notes(j.prive), notes(j.regle),
        el("div", { class: "vues suite" }, boutonJeu(j.commencer, nouvellePartie, "principal"))]
      : partie.numero < jeu.length ? dessinerQuestion() : dessinerResultat();
    $("fiche").replaceChildren(el("section", { class: "bande jeu" }, ...contenu));
  }

  // ---------- 9. Les mentions légales ----------
  const surMentions = () => location.hash === "#mentions";

  // Les textes sont dans langues/, sous « mentions » : des titres, des paragraphes et des liens
  function dessinerMentions() {
    $("fiche").replaceChildren(el("section", { class: "bande mentions" }, ...mots.mentions.flatMap((partie) => [
      el("h2", {}, partie.titre),
      ...partie.textes.map((texte) => el("p", {}, texte)),
      ...(partie.liens ? [notes(t("sources"), ...liens(partie.liens))] : []),
    ])));
  }

  // ---------- 10. Le démarrage ----------
  function toutRedessiner() {
    cocher();
    dessinerThemes();
    dessinerBarres();
    dessinerCourbe();
    retenir();
  }

  // Charge les textes d'une langue, puis réécrit toute la page
  async function parler(nouvelle) {
    [mots, fiches, historique, presidentielle] = await Promise.all(
      [`langues/${nouvelle}.json`, `fiches/${nouvelle}.json`, `historique/${nouvelle}.json`, `presidentielle/${nouvelle}.json`].map(lire));
    langue = nouvelle;
    document.documentElement.lang = langue;
    for (const e of document.querySelectorAll("[data-t]")) e.textContent = t(e.dataset.t);
    $("menu").setAttribute("aria-label", t("navigation"));
    $("themes").setAttribute("aria-label", t("themes"));
    $("langue").setAttribute("aria-label", t("langue"));
    $("langue").value = langue;
    for (const code of donnees.pays) $("pays-" + code).nextSibling.textContent = pays(code);
    // Le menu de la courbe, rangé par thème
    $("choix").replaceChildren(...Object.entries(mots.themes).filter(([id]) => id !== "tout").map(([id, nom]) =>
      el("optgroup", { label: nom }, ...donnees.indicateurs.filter((i) => i.theme === id)
        .map((i) => el("option", { value: i.id }, mots.indicateurs[i.id].nom)))));
    $("choix").value = indicateur;
    $("pied").textContent = t("pied", { date: jour(donnees.maj) });
    retenir();
    afficher();
  }

  // Dans l'ordre : l'adresse (…#en), le dernier choix du visiteur, puis le français
  function choisirLangue() {
    const connue = (l) => Object.hasOwn(LANGUES, l ?? "");
    if (connue(location.hash.slice(1))) langueChoisie = location.hash.slice(1);
    return connue(langueChoisie) ? langueChoisie : "fr";
  }

  async function demarrer() {
    [donnees, sources, sourcesHistorique, sourcesPresidentielle, resultats2022] = await Promise.all(
      ["donnees.json", "fiches/sources.json", "historique/sources.json", "presidentielle/sources.json", "presidentielle/2022.json"].map(lire));
    try {
      const m = JSON.parse(localStorage.getItem("comparateur"));
      const valides = m.choisis.filter((c) => donnees.pays.includes(c));
      if (valides.length) choisis = valides;
      if (donnees.indicateurs.some((i) => i.id === m.indicateur)) indicateur = m.indicateur;
      if (m.theme === "tout" || donnees.indicateurs.some((i) => i.theme === m.theme)) theme = m.theme;
      langueChoisie = m.langueChoisie;
    } catch {}
    $("choix").addEventListener("change", (e) => { indicateur = e.target.value; survol = null; dessinerCourbe(); retenir(); });
    $("langue").append(...Object.entries(LANGUES).map(([code, nom]) => el("option", { value: code, lang: code }, nom)));
    $("langue").addEventListener("change", (e) => { langueChoisie = e.target.value; parler(langueChoisie); });
    addEventListener("hashchange", () => {
      if (Object.hasOwn(LANGUES, location.hash.slice(1))) return parler(choisirLangue());
      afficher();
      scrollTo(0, 0);
    });
    dessinerCases();
    await parler(choisirLangue());
    const suiveur = new ResizeObserver(() => { if (!$("comparateur").hidden) dessinerCourbe(); }); // redessine si la fenêtre change de taille
    suiveur.observe($("graphe"));
  }
  demarrer().catch(() => { $("barres").textContent = mots ? t("erreur") : "Les chiffres n’ont pas pu être chargés. / The figures could not be loaded."; });
}
