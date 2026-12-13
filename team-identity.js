(function (root) {
  const aliases = new Map([
    ["man utd", "manchester united"], ["man united", "manchester united"],
    ["man city", "manchester city"], ["psg", "paris saint germain"],
    ["oporto", "porto"], ["bayern munich", "bayern munchen"],
    ["inter de milan", "inter milan"], ["atletico de madrid", "atletico madrid"],
    ["athletic de bilbao", "athletic club"], ["river plate argentina", "river plate"],
    ["internazionale", "inter milan"], ["internazionale milano", "inter milan"],
    ["la lakers", "los angeles lakers"], ["la kings", "los angeles kings"],
    ["sj sharks", "san jose sharks"], ["lask linz", "lask"],
    ["west brom", "west bromwich albion"], ["ad ceuta", "ceuta"], ["augsburgo", "augsburg"],
    ["olympique lyon", "lyon"], ["olympique lyonnais", "lyon"],
    ["olympique marsella", "marseille"], ["olympique de marsella", "marseille"], ["olympique de marseille", "marseille"],
    ["marsella", "marseille"], ["st louis city sc", "st louis city"], ["la clippers", "los angeles clippers"],
    ["new england", "new england revolution"], ["charlotte", "charlotte fc"],
    ["as monaco", "monaco"], ["stade rennais", "rennes"], ["lille osc", "lille"],
    ["us lecce", "lecce"], ["sassuolo calcio", "sassuolo"], ["us sassuolo calcio", "sassuolo"],
    ["club alianza lima", "alianza lima"],
    ["universitario de deportes", "universitario"], ["club universitario de deportes", "universitario"],
    ["chivas", "guadalajara"], ["cd guadalajara", "guadalajara"],
  ]);
  const women = /\b(?:femenin[oa]s?|femenil|women(?: s)?|ladies|damen|frauen|feminino|feminina|fem|liga f|w|wta|wnba)\b/g;
  const age = /\b(?:under|sub|u)\s*(\d{2})\b/g;
  const reserves = /\b(?:reserves?|reservas?|ii|equipo b)\b/g;
  const youth = /\b(?:juvenil(?:es)?|youth|junior(?:es)?|academy|academia)\b/g;
  const countries = { espana: "spain", inglaterra: "england", alemania: "germany", brasil: "brazil",
    francia: "france", fr: "france", italia: "italy", it: "italy", "paises bajos": "netherlands",
    eeuu: "united states", usa: "united states", "estados unidos": "united states", "reino unido": "united kingdom",
    escocia: "scotland", belgica: "belgium", mexico: "mexico", peru: "peru" };

  function fold(value) {
    return String(value ?? "").normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase()
      .replace(/ß/g, "ss").replace(/ø/g, "o").replace(/ł/g, "l")
      .replace(/&/g, " and ").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  }

  function identity(name, competition = "") {
    const label = fold(name);
    const context = label + " " + fold(competition);
    const female = [...context.matchAll(women)].length > 0;
    const ages = [...context.matchAll(age)].map((match) => match[1]);
    const reserve = [...context.matchAll(reserves)].length > 0 || /\s+b$/.test(label);
    const junior = [...context.matchAll(youth)].length > 0;
    const clean = label.replace(women, "").replace(age, "").replace(reserves, "").replace(youth, "").replace(/\s+b$/, "")
      .replace(/\s+/g, " ").trim().replace(/^(?:fc|cf) | (?:fc|cf)$/g, "");
    return { name: aliases.get(clean) || clean, division: [female ? "women" : "", ages[0] || (junior ? "youth" : ""), reserve ? "reserve" : ""].join("|") };
  }

  function sportKey(value) {
    const name = fold(value);
    return ({
      "futbol": "soccer", "football": "soccer", "association football": "soccer",
      "futbol americano": "american football", "ice hockey": "hockey", "icehockey": "hockey",
      "baloncesto": "basketball", "basquet": "basketball", "basquetbol": "basketball",
      "beisbol": "baseball", "voleibol": "volleyball",
      "formula 1": "f1", "formula one": "f1", "formula1": "f1", "moto gp": "motogp", "motociclismo": "motogp",
      "ufc": "mma", "artes marciales mixtas": "mma", "boxeo": "boxing", "tenis": "tennis",
    })[name] || name;
  }

  function compatible(left, right) {
    if (left.sport && right.sport && sportKey(left.sport) !== sportKey(right.sport)) return false;
    const country = (value) => countries[fold(value)] || fold(value);
    if (left.country && right.country && country(left.country) !== country(right.country)) return false;
    return identity(left.name, left.competition).division === identity(right.name, right.competition).division;
  }

  function sameTeam(left, right) {
    const home = identity(left.name);
    return Boolean(home.name && home.name === identity(right.name).name && compatible(left, right));
  }

  function selectTeam(query, candidates) {
    const unique = [...new Map(candidates.map((team) => [team.id, team])).values()];
    const eligible = unique.filter((team) => compatible(query, team));
    if (query.id) return { team: eligible.find((team) => team.id === query.id), pending: false };
    const exact = eligible.filter((team) => [team.name, ...(team.aliases || [])].some((name) => sameTeam(query, { ...team, name })));
    if (exact.length === 1) return { team: exact[0], pending: false };
    const competition = fold(query.competition);
    const scoped = exact.filter((team) => competition && fold(team.competition) === competition);
    if (scoped.length === 1) return { team: scoped[0], pending: false };
    return { team: null, pending: exact.length > 1 || unique.length > 0 };
  }

  const api = { fold, identity, compatible, sameTeam, selectTeam, sportKey };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.MundialTeamIdentity = api;
})(globalThis);
