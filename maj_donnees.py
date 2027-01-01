"""Télécharge les chiffres chez Eurostat et les range dans donnees.json.

Pour l'utiliser :  python3 maj_donnees.py
Pour ajouter un pays : son code dans PAYS, sa couleur et son drapeau dans style.css.
Pour ajouter un indicateur : une ligne dans INDICATEURS, et ses textes dans langues/.
"""
import csv, io, json, urllib.request
from datetime import date
from pathlib import Path

API = "https://ec.europa.eu/eurostat/api/dissemination/sdmx/2.1/data"
DEPUIS = 2016  # première année des courbes

# Codes Eurostat des pays (leurs noms sont traduits par le navigateur)
PAYS = ["FR", "ES", "IT", "DE"]

# « jeu » est le code du tableau chez Eurostat, « cle » les filtres appliqués.
# {pays} est remplacé par la liste des pays. « diviser » sert à afficher des millions.
# « pour » compare des pays de tailles différentes : pour=100 calcule un pourcentage de la
# population, pour=1000 un nombre pour 1 000 habitants. La population est celle du 1er janvier de l'année.
INDICATEURS = [
    dict(id="chomage", theme="travail", decimales=1,
         jeu="une_rt_m", cle="M.SA.TOTAL.PC_ACT.T.{pays}"),
    dict(id="jeunes", theme="travail", decimales=1,
         jeu="une_rt_m", cle="M.SA.Y_LT25.PC_ACT.T.{pays}"),
    dict(id="emploi", theme="travail", decimales=1,
         jeu="lfsi_emp_a", cle="A.EMP_LFS.T.Y20-64.PC_POP.{pays}"),
    dict(id="smic", theme="travail", decimales=0,
         jeu="earn_mw_cur", cle="S.EUR.{pays}"),
    dict(id="ecart", theme="travail", decimales=1,
         jeu="sdg_05_20", cle="A.PC.B-S_X_O.{pays}"),
    dict(id="vieactive", theme="travail", decimales=1,
         jeu="lfsi_dwl_a", cle="A.YR.T.{pays}"),
    dict(id="superieur", theme="etudes", decimales=1,
         jeu="edat_lfse_03", cle="A.T.Y25-34.PC.ED5-8.{pays}"),
    dict(id="college", theme="etudes", decimales=1,
         jeu="edat_lfse_03", cle="A.T.Y25-64.PC.ED0-2.{pays}"),
    dict(id="decrochage", theme="etudes", decimales=1,
         jeu="edat_lfse_14", cle="A.T.POP.Y18-24.PC.{pays}"),
    dict(id="maths", theme="etudes", decimales=1,
         jeu="educ_outc_pisa", cle="A.LOW.EF461.T.PC.{pays}"),
    dict(id="emploi20", theme="etudes", decimales=1,
         jeu="yth_empl_010", cle="A.T.Y20-24.PC.TOTAL.{pays}"),
    dict(id="insertion", theme="etudes", decimales=1,
         jeu="edat_lfse_24", cle="A.Y1-3.ED3-8.Y20-34.T.PC.{pays}"),
    dict(id="surqualif", theme="etudes", decimales=1,
         jeu="lfsa_eoqgan", cle="A.TOTAL.Y25-34.T.PC.{pays}"),
    dict(id="salaire30", theme="etudes", decimales=2,
         jeu="earn_ses_pub2a", cle="A.GE10.Y_LT30.EUR.{pays}"),
    dict(id="pibtotal", theme="economie", decimales=0, diviser=1000,  # de millions à milliards
         jeu="nama_10_gdp", cle="A.CP_MEUR.B1GQ.{pays}"),
    dict(id="pib", theme="economie", decimales=0,
         jeu="nama_10_pc", cle="A.PC_EU27_2020_HAB_MPPS_CP.B1GQ.{pays}"),
    dict(id="inflation", theme="economie", decimales=1,
         jeu="prc_hicp_minr", cle="M.RCH_A.TOTAL.{pays}"),
    dict(id="dette", theme="economie", decimales=1,
         jeu="gov_10q_ggdebt", cle="Q.GD.S13.PC_GDP.{pays}"),
    dict(id="montantdette", theme="economie", decimales=0, diviser=1000,  # de millions à milliards
         jeu="gov_10q_ggdebt", cle="Q.GD.S13.MIO_EUR.{pays}"),
    dict(id="dettehabitant", theme="economie", decimales=0, pour=1_000_000,  # de millions à euros
         jeu="gov_10q_ggdebt", cle="Q.GD.S13.MIO_EUR.{pays}"),
    dict(id="habitants", theme="population", decimales=1, diviser=1_000_000,
         jeu="demo_gind", cle="A.JAN.{pays}"),
    dict(id="age", theme="population", decimales=1,
         jeu="demo_pjanind", cle="A.MEDAGEPOP.{pays}"),
    dict(id="seniors", theme="population", decimales=1,
         jeu="demo_pjanind", cle="A.PC_Y65_MAX.{pays}"),
    dict(id="fecondite", theme="population", decimales=2,
         jeu="demo_find", cle="A.TOTFERRT.{pays}"),
    dict(id="vie", theme="population", decimales=1,
         jeu="demo_mlexpec", cle="A.YR.T.Y_LT1.{pays}"),
    dict(id="femmes", theme="population", decimales=1, pour=100,
         jeu="demo_pjan", cle="A.NR.TOTAL.F.{pays}"),
    dict(id="nes", theme="immigration", decimales=1, pour=100,
         jeu="migr_pop3ctb", cle="A.FOR.TOTAL.NR.T.{pays}"),
    dict(id="etrangers", theme="immigration", decimales=1, pour=100,
         jeu="migr_pop1ctz", cle="A.FOR_STLS.TOTAL.NR.T.{pays}"),
    dict(id="arrivees", theme="immigration", decimales=1, pour=1000,
         jeu="migr_imm1ctz", cle="A.TOTAL.COMPLET.TOTAL.NR.T.{pays}"),
    dict(id="departs", theme="immigration", decimales=1, pour=1000,
         jeu="migr_emi2", cle="A.TOTAL.COMPLET.NR.T.{pays}"),
    dict(id="solde", theme="immigration", decimales=1,
         jeu="demo_gind", cle="A.CNMIGRATRT.{pays}"),
    dict(id="titres", theme="immigration", decimales=1, pour=1000,
         jeu="migr_resfirst", cle="A.TOTAL.TOTAL.TOTAL.PER.{pays}"),
    dict(id="asile", theme="immigration", decimales=1, pour=1000,
         jeu="migr_asyappctza", cle="A.EXT_EU27_2020.FRST.T.PER.TOTAL.{pays}"),
    dict(id="emploines", theme="immigration", decimales=1,
         jeu="lfsa_ergacob", cle="A.PC.T.Y20-64.FOR.{pays}"),
    dict(id="retraites", theme="retraites", decimales=1, diviser=1_000_000,
         jeu="spr_pns_ben", cle="A.TOTAL.TOTAL.OLD_TOT.T.PER.{pays}"),
    dict(id="pensions", theme="retraites", decimales=1,
         jeu="spr_exp_pens", cle="A.TOTAL.TOTAL.PC_GDP.{pays}"),
    dict(id="dependance", theme="retraites", decimales=1,
         jeu="demo_pjanind", cle="A.OLDDEP1.{pays}"),
    dict(id="pauvrete", theme="quotidien", decimales=1,
         jeu="ilc_li02", cle="A.MED_EI.PC.B_60.T.TOTAL.{pays}"),
    dict(id="gini", theme="quotidien", decimales=1,
         jeu="ilc_di12", cle="A.TOTAL.GINI_HND.{pays}"),
    dict(id="foyer", theme="quotidien", decimales=1,
         jeu="yth_demo_030", cle="A.AVG.T.{pays}"),
    dict(id="renouvelables", theme="quotidien", decimales=1,
         jeu="nrg_ind_ren", cle="A.REN.PC.{pays}"),
]

# La population au 1er janvier, qui sert aux calculs « pour »
POPULATION = dict(jeu="demo_gind", cle="A.JAN.{pays}")


def telecharger(ind):
    """Renvoie les lignes du tableau Eurostat, une par pays et par date."""
    cle = ind["cle"].format(pays="+".join(PAYS))
    url = f"{API}/{ind['jeu']}/{cle}?format=SDMX-CSV&startPeriod={DEPUIS}"
    with urllib.request.urlopen(url, timeout=120) as reponse:
        return list(csv.DictReader(io.StringIO(reponse.read().decode("utf-8"))))


def ranger(ind, lignes, population):
    """Transforme les lignes en { pays: [[date, valeur, remarque], ...] }.

    Avec « pour », on ajoute les deux nombres du calcul : [date, valeur, remarque, personnes, habitants].
    """
    series = {code: [] for code in PAYS}
    for l in sorted(lignes, key=lambda l: l["TIME_PERIOD"]):
        if not l["OBS_VALUE"]:
            continue  # on ignore les cases vides
        pays, quand, valeur, remarque = l["geo"], l["TIME_PERIOD"], float(l["OBS_VALUE"]), l["OBS_FLAG"]
        if "pour" not in ind:
            series[pays].append([quand, round(valeur / ind.get("diviser", 1), 3), remarque])
        elif (pays, quand[:4]) in population:
            habitants, autre = population[pays, quand[:4]]
            # Si l'un des deux nombres est provisoire, le résultat l'est aussi
            remarque = "".join(sorted(set(remarque + autre)))
            series[pays].append([quand, round(ind["pour"] * valeur / habitants, 3), remarque, round(valeur), habitants])
    return series


def main():
    resultat = {"maj": date.today().isoformat(), "pays": PAYS, "indicateurs": []}
    population = {(l["geo"], l["TIME_PERIOD"]): (int(float(l["OBS_VALUE"])), l["OBS_FLAG"])
                  for l in telecharger(POPULATION) if l["OBS_VALUE"]}
    for ind in INDICATEURS:
        series = ranger(ind, telecharger(ind), population)
        if not any(series.values()):
            raise SystemExit(f"Aucun chiffre reçu pour {ind['id']} : donnees.json n'est pas modifié.")
        fiche = {k: ind[k] for k in ("id", "theme", "decimales", "jeu", "pour") if k in ind}
        resultat["indicateurs"].append({**fiche, "series": series})
        print(ind["id"], {p: s[-1] if s else None for p, s in series.items()})
    # On n'écrit le fichier qu'à la fin : si une étape échoue, l'ancien reste intact.
    Path(__file__).with_name("donnees.json").write_text(
        json.dumps(resultat, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


if __name__ == "__main__":
    main()
