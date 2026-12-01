"""
Complément USDA (SR28) pour les ingrédients végétaux absents de CIQUAL.

Usage : python3 scripts/build-usda.py <dossier contenant FOOD_DES.txt, NUT_DATA.txt, NUTR_DEF.txt>
Sortie : src/data/generated/usda-complement.json

Source : USDA ARS, National Nutrient Database for Standard Reference, Legacy Release 28
(domaine public). Seuls les aliments listés dans SELECTION sont extraits, avec un nom
français choisi par Vegan Life ; les valeurs ne sont ni modifiées ni complétées, à
une conversion près : les glucides USDA (« par différence ») incluent les fibres,
alors que CIQUAL les exclut ; on retire donc les fibres pour rester comparable.
"""
import hashlib, json, os, sys, datetime

SELECTION = [
    # (code NDB, nom français, groupe, sous-groupe)
    ('12195', "Purée d'amande (beurre d'amande), sans sel ajouté", 'fruits, légumes, légumineuses et oléagineux', 'fruits à coque et graines oléagineuses'),
    ('12088', 'Purée de noix de cajou, sans sel ajouté', 'fruits, légumes, légumineuses et oléagineux', 'fruits à coque et graines oléagineuses'),
    ('12040', 'Purée de graines de tournesol, sans sel ajouté', 'fruits, légumes, légumineuses et oléagineux', 'fruits à coque et graines oléagineuses'),
    ('12108', 'Noix de coco râpée, séchée, non sucrée', 'fruits, légumes, légumineuses et oléagineux', 'fruits à coque et graines oléagineuses'),
    ('12147', 'Pignon de pin, séché', 'fruits, légumes, légumineuses et oléagineux', 'fruits à coque et graines oléagineuses'),
    ('12151', 'Pistache, crue', 'fruits, légumes, légumineuses et oléagineux', 'fruits à coque et graines oléagineuses'),
    ('16014', 'Haricot noir, sec', 'fruits, légumes, légumineuses et oléagineux', 'légumineuses'),
    ('16015', "Haricot noir, bouilli/cuit à l'eau, sans sel ajouté", 'fruits, légumes, légumineuses et oléagineux', 'légumineuses'),
    ('16001', 'Haricot azuki, sec', 'fruits, légumes, légumineuses et oléagineux', 'légumineuses'),
    ('16002', "Haricot azuki, bouilli/cuit à l'eau, sans sel ajouté", 'fruits, légumes, légumineuses et oléagineux', 'légumineuses'),
    ('11211', 'Edamame (fève de soja verte), surgelé, cru', 'fruits, légumes, légumineuses et oléagineux', 'légumineuses'),
    ('11212', 'Edamame (fève de soja verte), cuit', 'fruits, légumes, légumineuses et oléagineux', 'légumineuses'),
    ('48052', 'Gluten de blé (gluten vital, pour seitan maison)', 'aides culinaires et ingrédients divers', 'ingrédients pour végétariens'),
    ('12115', 'Crème de coco, crue (extraite de la noix râpée)', 'fruits, légumes, légumineuses et oléagineux', 'fruits à coque et graines oléagineuses'),
    ('20031', 'Millet, cru', 'produits céréaliers', 'céréales et graines'),
    ('19165', 'Cacao maigre en poudre, non sucré (13,7 % de matières grasses)', 'produits sucrés', 'chocolats et produits à base de chocolat'),
    ('16055', 'Caroube, farine', 'produits sucrés', 'chocolats et produits à base de chocolat'),
]

NUTR = {  # identifiant Vegan Life -> numéros de nutriment SR28 (le premier présent est retenu)
    'protein': ['203'], 'fat': ['204'], 'fiber': ['291'], 'sugars': ['269'],
    'sfa': ['606'], 'mufa': ['645'], 'pufa': ['646'],
    'ala': ['851', '619'], 'la': ['675', '618'], 'aa': ['855', '620'], 'epa': ['629'], 'dha': ['621'],
    'calcium': ['301'], 'iron': ['303'], 'magnesium': ['304'], 'zinc': ['309'], 'selenium': ['317'],
    'potassium': ['306'], 'phosphorus': ['305'], 'copper': ['312'], 'manganese': ['315'], 'sodium': ['307'],
    'vitA': ['320'], 'betaCarotene': ['321'], 'vitD': ['328'], 'vitE': ['323'], 'vitK1': ['430'], 'vitK2': ['428'],
    'vitC': ['401'], 'b1': ['404'], 'b2': ['405'], 'b3': ['406'], 'b5': ['410'], 'b6': ['415'],
    'b9': ['435', '432'], 'folicAcid': ['431'], 'b12': ['418'],
}

def rows(path):
    with open(path, encoding='latin-1') as f:
        for line in f:
            yield [x.strip('~') for x in line.rstrip('\r\n').split('^')]

def main(src):
    codes = {c for c, *_ in SELECTION}
    names = {r[0]: r[2] for r in rows(os.path.join(src, 'FOOD_DES.txt')) if r[0] in codes}
    data = {}
    for r in rows(os.path.join(src, 'NUT_DATA.txt')):
        if r[0] in codes and r[2] != '':
            data.setdefault(r[0], {})[r[1]] = float(r[2])
    foods = []
    for code, fr, group, sub in SELECTION:
        d = data[code]
        n = {}
        for nid, nums in NUTR.items():
            for num in nums:
                if num in d:
                    n[nid] = round(d[num], 4)
                    break
        if '205' in d:
            n['carbs'] = round(max(0.0, d['205'] - d.get('291', 0.0)), 2)
        foods.append({'id': f'usda:{code}', 'name': fr, 'sci': names[code], 'group': group, 'subgroup': sub, 'n': n})
    sha = {f: hashlib.sha256(open(os.path.join(src, f), 'rb').read()).hexdigest() for f in ('FOOD_DES.txt', 'NUT_DATA.txt', 'NUTR_DEF.txt')}
    meta = {
        'source': 'USDA SR28', 'publisher': 'USDA Agricultural Research Service', 'version': 'Standard Reference Legacy Release 28 (2015, révisé 2018)',
        'retrievedFrom': 'https://raw.githubusercontent.com/alyssaq/usda-sqlite/master/data/ (copie des fichiers ASCII officiels)',
        'officialSite': 'https://fdc.nal.usda.gov/', 'sha256': sha, 'retrievedAt': datetime.date.today().isoformat(),
        'citation': 'U.S. Department of Agriculture, Agricultural Research Service. USDA National Nutrient Database for Standard Reference, Legacy Release 28.',
        'notes': "Complément aux aliments absents de CIQUAL. Glucides = glucides par différence moins fibres. Iode non mesuré dans SR28 (absent, non complété).",
        'foods': len(foods),
    }
    out = os.path.join(os.path.dirname(__file__), '..', 'src', 'data', 'generated', 'usda-complement.json')
    json.dump({'meta': meta, 'foods': foods}, open(out, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print(f'{len(foods)} aliments écrits dans {out}')

if __name__ == '__main__':
    main(sys.argv[1])
