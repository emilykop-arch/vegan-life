/**
 * Références scientifiques citées dans l'application.
 * Chaque affirmation sur la biodisponibilité renvoie à une ou plusieurs de ces entrées.
 */
export interface ScientificRef {
  id: string;
  citation: string;
  url?: string;
}

export const REFS: Record<string, ScientificRef> = {
  hallberg1989: { id: 'hallberg1989', citation: 'Hallberg L, Brune M, Rossander L. The role of vitamin C in iron absorption. Int J Vitam Nutr Res Suppl. 1989;30:103-108.' },
  hurrell2010: { id: 'hurrell2010', citation: 'Hurrell R, Egli I. Iron bioavailability and dietary reference values. Am J Clin Nutr. 2010;91(5):1461S-1467S.', url: 'https://doi.org/10.3945/ajcn.2010.28674F' },
  hurrell1999: { id: 'hurrell1999', citation: 'Hurrell RF, Reddy M, Cook JD. Inhibition of non-haem iron absorption in man by polyphenolic-containing beverages. Br J Nutr. 1999;81(4):289-295.' },
  hunt2003: { id: 'hunt2003', citation: 'Hunt JR. Bioavailability of iron, zinc, and other trace minerals from vegetarian diets. Am J Clin Nutr. 2003;78(3 Suppl):633S-639S.' },
  gibson2018: { id: 'gibson2018', citation: 'Gibson RS, Raboy V, King JC. Implications of phytate in plant-based foods for iron and zinc bioavailability, setting dietary requirements, and formulating programs and policies. Nutr Rev. 2018;76(11):793-804.' },
  lonnerdal2000: { id: 'lonnerdal2000', citation: 'Lönnerdal B. Dietary factors influencing zinc absorption. J Nutr. 2000;130(5S Suppl):1378S-1383S.' },
  lonnerdal2010: { id: 'lonnerdal2010', citation: 'Lönnerdal B. Calcium and iron absorption — mechanisms and public health relevance. Int J Vitam Nutr Res. 2010;80(4-5):293-299.' },
  weaver1999: { id: 'weaver1999', citation: 'Weaver CM, Proulx WR, Heaney R. Choices for achieving adequate dietary calcium with a vegetarian diet. Am J Clin Nutr. 1999;70(3 Suppl):543S-548S.' },
  heaney1988: { id: 'heaney1988', citation: 'Heaney RP, Weaver CM, Recker RR. Calcium absorbability from spinach. Am J Clin Nutr. 1988;47(4):707-709.' },
  zhao2005: { id: 'zhao2005', citation: 'Zhao Y, Martin BR, Weaver CM. Calcium bioavailability of calcium carbonate fortified soymilk is equivalent to cow’s milk in young women. J Nutr. 2005;135(10):2379-2382.' },
  heaney2006: { id: 'heaney2006', citation: 'Heaney RP, Rafferty K. The settling problem in calcium-fortified soybean drinks. J Am Diet Assoc. 2006;106(11):1753.' },
  burdge2005: { id: 'burdge2005', citation: 'Burdge GC, Calder PC. Conversion of alpha-linolenic acid to longer-chain polyunsaturated fatty acids in human adults. Reprod Nutr Dev. 2005;45(5):581-597.' },
  davis2003: { id: 'davis2003', citation: 'Davis BC, Kris-Etherton PM. Achieving optimal essential fatty acid status in vegetarians: current knowledge and practical implications. Am J Clin Nutr. 2003;78(3 Suppl):640S-646S.' },
  arterburn2008: { id: 'arterburn2008', citation: 'Arterburn LM, Oken HA, Bailey Hall E, et al. Algal-oil capsules and cooked salmon: nutritionally equivalent sources of docosahexaenoic acid. J Am Diet Assoc. 2008;108(7):1204-1209.' },
  brown2004: { id: 'brown2004', citation: 'Brown MJ, Ferruzzi MG, Nguyen ML, et al. Carotenoid bioavailability is higher from salads ingested with full-fat than with fat-reduced salad dressings. Am J Clin Nutr. 2004;80(2):396-403.' },
  young1994: { id: 'young1994', citation: 'Young VR, Pellett PL. Plant proteins in relation to human protein and amino acid nutrition. Am J Clin Nutr. 1994;59(5 Suppl):1203S-1212S.' },
  watanabe2007: { id: 'watanabe2007', citation: 'Watanabe F. Vitamin B12 sources and bioavailability. Exp Biol Med. 2007;232(10):1266-1274.' },
  thomson2008: { id: 'thomson2008', citation: 'Thomson CD, Chisholm A, McLachlan SK, Campbell JM. Brazil nuts: an effective way to improve selenium status. Am J Clin Nutr. 2008;87(2):379-384.' },
  melina2016: { id: 'melina2016', citation: 'Melina V, Craig W, Levin S. Position of the Academy of Nutrition and Dietetics: Vegetarian Diets. J Acad Nutr Diet. 2016;116(12):1970-1980.' },
  anses2018algues: { id: 'anses2018algues', citation: 'Anses (2018). Avis relatif au risque d’excès d’apport en iode lié à la consommation d’algues dans les denrées alimentaires (saisine 2017-SA-0086).' },
  anses2021: { id: 'anses2021', citation: 'Anses (2021). Références nutritionnelles en vitamines et minéraux pour la population française.', url: 'https://www.anses.fr/en/content/dietary-reference-values-vitamins-and-minerals' },
  efsa2017: { id: 'efsa2017', citation: 'EFSA (2017). Dietary reference values for nutrients: Summary report. EFSA supporting publication 2017:e15121.', url: 'https://www.efsa.europa.eu/en/supporting/pub/e15121' },
  reg1924: { id: 'reg1924', citation: 'Règlement (CE) n° 1924/2006 concernant les allégations nutritionnelles et de santé, annexe (« source de », « source d’oméga-3 », « source de fibres »).', url: 'https://eur-lex.europa.eu/eli/reg/2006/1924/oj' },
  reg1169: { id: 'reg1169', citation: 'Règlement (UE) n° 1169/2011 concernant l’information des consommateurs sur les denrées alimentaires, annexe XIII (valeurs nutritionnelles de référence).', url: 'https://eur-lex.europa.eu/eli/reg/2011/1169/oj' },
  ciqual2025: { id: 'ciqual2025', citation: 'Anses. 2025. Table de composition nutritionnelle des aliments Ciqual.', url: 'https://ciqual.anses.fr/' },
};

export type EvidenceLevel = 'high' | 'moderate' | 'limited';
export const EVIDENCE_LABEL: Record<EvidenceLevel, string> = {
  high: 'Niveau de preuve élevé',
  moderate: 'Niveau de preuve modéré',
  limited: 'Niveau de preuve limité',
};
