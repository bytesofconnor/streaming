/** Natural Earth numeric ids used by world-atlas countries-110m. */
export const ISO_NUMERIC: Record<string, string> = {
  US: "840", CA: "124", MX: "484", BR: "076", AR: "032", CL: "152", PE: "604",
  CO: "170", VE: "862", UY: "858", PY: "600", BO: "068", EC: "218", CU: "192",
  GB: "826", IE: "372", FR: "250", DE: "276", IT: "380", ES: "724", PT: "620",
  NL: "528", BE: "056", AT: "040", CH: "756", SE: "752", NO: "578", DK: "208",
  FI: "246", IS: "352", PL: "616", CZ: "203", HU: "348", RO: "642", UA: "804",
  RU: "643", GR: "300", JP: "392", CN: "156", KR: "410", IN: "356", TW: "158",
  HK: "344", VN: "704", TH: "764", ID: "360", PH: "608", AU: "036", NZ: "554",
  EG: "818", NG: "566", ZA: "710", MA: "504", KE: "404", GH: "288", TR: "792",
  IR: "364", IL: "376", SA: "682", AE: "784",
};

export const NUMERIC_ISO: Record<string, string> = Object.fromEntries(
  Object.entries(ISO_NUMERIC).map(([iso, numeric]) => [String(Number(numeric)), iso]),
);

export const ATLAS_NAME: Record<string, string> = {
  "United States of America": "US",
  "United Kingdom": "GB",
  "Czechia": "CZ",
  "Republic of Korea": "KR",
  "South Korea": "KR",
  "Dem. Rep. Korea": "KP",
  "China": "CN",
  "Taiwan": "TW",
  Russia: "RU",
};
