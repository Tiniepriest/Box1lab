"""Testgevallen voor de Franse engine, doorgerekend met OpenFisca-France en onze bedragen voor 2027."""

import json
import multiprocessing
import pathlib
import random

import openfisca_france
import yaml
from openfisca_core.periods import period
from openfisca_core.reforms import Reform
from openfisca_core.simulation_builder import SimulationBuilder

WORTEL = pathlib.Path(__file__).resolve().parents[2]
P = yaml.safe_load((WORTEL / "data/fr/parameters/2027.yaml").read_text())
# Alle jaren krijgen hetzelfde inkomen en dezelfde regels, zodat "twee jaar terug" overal hetzelfde geeft.
JAREN = range(2025, 2028)
MAANDEN = [f"{j}-{m:02d}" for j in JAREN for m in range(1, 13)]
ALLES = period("year:2023-01-01:8")


def zet(node, waarde):
    node.update(period=ALLES, value=waarde)


def regels(p):
    i, b = p.impot_revenu, P["impot"]
    for k, t in enumerate(b["bareme"]):
        zet(i.bareme_ir_depuis_1945.bareme.brackets[k].threshold, t["seuil"])
    q = i.calcul_impot_revenu.plaf_qf
    zet(q.decote.seuil_celib, b["decote"]["celibataire"])
    zet(q.decote.seuil_couple, b["decote"]["couple"])
    zet(q.plafond_avantages_procures_par_demi_part.general, b["plafonnement"]["demi_part"])
    zet(q.plafond_avantages_procures_par_demi_part.celib_enf, b["plafonnement"]["parent_isole_premier_enfant"])
    d = i.calcul_revenus_imposables
    zet(d.deductions.abatpro.min, P["abattements"]["salaires"]["minimum"])
    zet(d.deductions.abatpro.max, P["abattements"]["salaires"]["maximum"])
    pal = P["abattements"]["plus_de_65_ans"]["paliers"]
    o = d.abat_rni.contribuable_age_invalide
    zet(o.brackets[0].amount, pal[0]["montant"])
    zet(o.brackets[1].amount, pal[1]["montant"])
    zet(o.brackets[1].threshold, pal[0]["revenu_jusqu_a"])
    zet(o.brackets[2].threshold, pal[1]["revenu_jusqu_a"])
    s = p.prelevements_sociaux
    pss = P["plafond_securite_sociale"]["annuel"]
    zet(s.pss.plafond_securite_sociale_annuel, pss)
    zet(s.pss.plafond_securite_sociale_mensuel, pss / 12)
    r = P["csg"]["retraite"]["seuils"]
    sr = s.contributions_sociales.csg.remplacement.seuils
    for n, naam in ((1, "reduit"), (2, "median"), (3, "normal")):
        blok = getattr(sr, f"seuil_rfr{n}")
        # OpenFisca rekent met "tot en met"; bij ons begint het hogere tarief op de grens zelf.
        zet(getattr(blok, f"seuil_rfr{n}"), r[naam]["base"] - (0 if n == 1 else 0.01))
        zet(getattr(blok, f"demi_part_suppl_rfr{n}"), r[naam]["demi_part"])
    f, fam = P["familles"], p.prestations_sociales.prestations_familiales
    zet(fam.bmaf.bmaf, f["bmaf"])
    af = fam.prestations_generales.af.af_cond_ress
    pl = f["allocations_familiales"]["plafonds"]
    zet(af.plafond_tranche_1_base, pl["tranche_1"])
    zet(af.plafond_tranche_2_base, pl["tranche_2"])
    zet(af.plafond_tranche_1, pl["tranche_1"] + 2 * pl["par_enfant"])
    zet(af.plafond_tranche_2, pl["tranche_2"] + 2 * pl["par_enfant"])
    zet(af.majoration_plafond_par_enfant_supplementaire, pl["par_enfant"])
    cf = fam.prestations_generales.cf.cf_plaf
    zet(cf.plafond_ressources_0_enfant, f["complement_familial"]["plafond"]["base"])
    zet(cf.majoration.biactifs_isoles, f["complement_familial"]["plafond"]["deux_revenus_ou_isole"])
    zet(fam.education_presence_parentale.ars.ars_plaf.plafond_ressources, f["rentree_scolaire"]["plafond"]["base"])
    zet(p.prestations_sociales.solidarite_insertion.minima_sociaux.ppa.pa_m.montant_de_base,
        P["prime_activite"]["montant_de_base"])
    return p


def stelsel(maximum_pensioen):
    """De regels van 2027 met dit maximum voor de aftrek van 10% op pensioen."""

    def pas_aan(p):
        regels(p)
        zet(p.impot_revenu.calcul_revenus_imposables.deductions.abatpen.max, maximum_pensioen)
        zet(p.impot_revenu.calcul_revenus_imposables.deductions.abatpen.min, P["abattements"]["pensions"]["minimum"])
        return p

    class Regels2027(Reform):
        name = "Regels 2027"

        def apply(self):
            self.modify_parameters(pas_aan)

    return Regels2027(openfisca_france.FranceTaxBenefitSystem())


OUD = stelsel(P["abattements"]["pensions"]["maximum_non_imposables"])
BASIS = openfisca_france.FranceTaxBenefitSystem()
NIEUW = stelsel(P["abattements"]["pensions"]["maximum"])


def situatie(f):
    ind = {}
    for k, a in enumerate(f["adultes"]):
        x = {"date_naissance": {"ETERNITY": f"{2027 - a['age']}-01-01"}}
        if a["situation"] == "retraite":
            x["retraite_brute"] = {m: a["brut"] / 12 for m in MAANDEN}
        elif a["situation"] == "salarie":
            x["salaire_de_base"] = {m: a["brut"] / 12 for m in MAANDEN}
            x["categorie_salarie"] = {m: "prive_cadre" if a["cadre"] else "prive_non_cadre" for m in MAANDEN}
            x["contrat_de_travail_debut"] = {m: "2020-01-01" for m in MAANDEN}
        if a.get("per"):
            x["f6ns"] = {str(j): a["per"] for j in JAREN}
        if len(f["adultes"]) == 2:
            x["statut_marital"] = {m: "marie" for m in MAANDEN}
        ind[f"a{k}"] = x
    for k, leeftijd in enumerate(f["enfants"]):
        # Jarig op 1 januari: de leeftijd is dan heel 2027 gelijk.
        ind[f"k{k}"] = {"date_naissance": {"ETERNITY": f"{2027 - leeftijd}-01-01"}}
    vol = [k for k in ind if k[0] == "a"]
    kin = [k for k in ind if k[0] == "k"]
    ff = {"declarants": vol, "personnes_a_charge": kin}
    if len(vol) == 1 and kin:
        ff["caseT"] = {str(j): True for j in JAREN}
    fam = {"parents": vol, "enfants": kin}
    if not f["soutienFamilial"]:
        fam["asf"] = {m: 0 for m in MAANDEN}
    return {
        "individus": ind,
        "foyers_fiscaux": {"f": ff},
        "familles": {"m": fam},
        "menages": {"h": {
            "personne_de_reference": vol[:1], "conjoint": vol[1:], "enfants": kin,
            "statut_occupation_logement": {
                m: "proprietaire" if f["logementSansCharge"] else "locataire_vide" for m in MAANDEN},
            "loyer": {m: 0 if f["logementSansCharge"] else 700 for m in MAANDEN},
        }},
    }


def bereken(f, stelsel_, rfr=None):
    s = situatie(f)
    # Huurtoeslag zit niet in onze site; zonder dit telt OpenFisca hem mee voor de prime d'activité.
    s["familles"]["m"]["aide_logement"] = {m: 0 for m in MAANDEN}
    if rfr is not None:
        # Het CSG-tarief op pensioen kijkt twee jaar terug. Zonder deze waarde raakt OpenFisca in een kringetje.
        s["foyers_fiscaux"]["f"]["rfr"] = {str(j): rfr for j in range(2021, 2027)}
    sim = SimulationBuilder().build_from_entities(stelsel_, s)

    def tel(naam):
        v = stelsel_.get_variable(naam)
        maand = str(v.definition_period).endswith("month")
        return float((sim.calculate_add(naam, "2027") if maand else sim.calculate(naam, "2027")).sum())

    impot = tel("ip_net")
    impot_2025 = float(sim.calculate("ip_net", "2025").sum())
    crds = 1 - P["csg"]["crds"]
    return tel("rfr"), impot_2025, {
        "net": round(tel("salaire_net") + tel("retraite_nette"), 2),
        "impot": round(0 if impot < P["impot"]["seuil_recouvrement"] else impot, 2),
        "parts": float(sim.calculate("nbptr", "2027")[0]),
        "allocationsFamiliales": round(tel("af") * crds, 2),
        "complementFamilial": round(tel("cf") * crds, 2),
        "rentreeScolaire": round(tel("ars") * crds, 2),
        "soutienFamilial": round(tel("asf") * crds, 2),
        "primeActivite": round(tel("ppa") * crds, 2),
    }


def reken(f):
    if not any(a["situation"] == "retraite" for a in f["adultes"]):
        return bereken(f, NIEUW)[2]

    def stabiel(stelsel_):
        rfr = 0.0
        for _ in range(4):
            nieuw, impot_2025, uit = bereken(f, stelsel_, rfr)
            if abs(nieuw - rfr) < 1:
                break
            rfr = nieuw
        return impot_2025, uit

    # Wie over het inkomen van 2025 geen belasting betaalde, houdt de oude aftrek (wet 2026-1330, artikel 7, II).
    # De toets gebruikt de regels van 2025 zelf, dus het stelsel zonder onze wijzigingen.
    impot_2025 = stabiel(BASIS)[0]
    return stabiel(OUD)[1] if impot_2025 < P["impot"]["seuil_recouvrement"] else stabiel(NIEUW)[1]


def willekeurig(r):
    paar = r.random() < 0.5
    gepens = r.random() < 0.2
    volw = []
    for k in range(2 if paar else 1):
        if gepens:
            volw.append({"age": r.randint(62, 85), "situation": "retraite",
                         "brut": r.randrange(9000, 60000, 100), "cadre": False, "complementaire": 0, "per": 0})
        elif k == 1 and r.random() < 0.25:
            volw.append({"age": 40, "situation": "sans", "brut": 0, "cadre": False, "complementaire": 0, "per": 0})
        else:
            brut = r.randrange(9000, 45000, 100) if r.random() < 0.7 else r.randrange(45000, 200000, 500)
            volw.append({"age": r.randint(26, 61), "situation": "salarie", "brut": brut,
                         "cadre": brut > 45000 and r.random() < 0.7, "complementaire": 0,
                         "per": r.choice([0, 0, 0, 500, 2000, 3500])})
    # Onder 3 jaar hoort de PAJE erbij, die we niet rekenen; met 4 jaar vallen ook de maanden ervoor daarbuiten.
    kinderen = [] if gepens or r.random() < 0.35 else [r.randint(4, 19) for _ in range(r.choice([1, 1, 2, 2, 2, 3, 3, 4]))]
    alleen_ouder = not paar and bool(kinderen)
    return {"adultes": volw, "enfants": kinderen, "logementSansCharge": r.random() < 0.3,
            "soutienFamilial": alleen_ouder and r.random() < 0.4}


def volw(brut, situation="salarie", age=39, cadre=False, per=0):
    return {"age": age, "situation": situation, "brut": brut, "cadre": cadre, "complementaire": 0, "per": per}


def foyer(adultes, enfants=(), logement=False, asf=False):
    return {"adultes": adultes, "enfants": list(enfants), "logementSansCharge": logement, "soutienFamilial": asf}


VAST = {
    "alleenstaand 24.000": foyer([volw(24000)]),
    "alleenstaand 36.000": foyer([volw(36000)]),
    "alleenstaand cadre 60.000": foyer([volw(60000, cadre=True)]),
    "paar 36.000 + 30.000, 2 kinderen": foyer([volw(36000), volw(30000)], (5, 9)),
    "paar cadre 60.000 + 0, 3 kinderen": foyer([volw(60000, cadre=True), volw(0, "sans")], (4, 8, 12)),
    "alleenstaande ouder 28.000, 1 kind": foyer([volw(28000)], (7,), asf=True),
    "gepensioneerde 21.000 (oude aftrek)": foyer([volw(21000, "retraite", 70)]),
    "gepensioneerde 22.290 (nieuwe aftrek)": foyer([volw(22290, "retraite", 70)]),
    "gepensioneerd paar 2 x 19.260 (nieuwe aftrek)": foyer([volw(19260, "retraite", 70), volw(19260, "retraite", 70)]),
}

if __name__ == "__main__":
    r = random.Random(2027)
    gevallen = [{"naam": n, "foyer": f} for n, f in VAST.items()]
    gevallen += [{"naam": f"willekeurig {k + 1}", "foyer": willekeurig(r)} for k in range(200)]
    with multiprocessing.get_context("fork").Pool() as pool:
        for g, verwacht in zip(gevallen, pool.map(reken, [g["foyer"] for g in gevallen], chunksize=4)):
            g["verwacht"] = verwacht
    uit = {"bron": f"OpenFisca-France {__import__('importlib.metadata').metadata.version('openfisca-france')}",
           "parameters": "data/fr/parameters/2027.yaml", "gevallen": gevallen}
    doel = WORTEL / "data/fr/testgevallen/openfisca-2027.json"
    doel.write_text(json.dumps(uit, ensure_ascii=False, indent=1) + "\n")
    print(len(gevallen), "gevallen geschreven")
