import {
  CITY_ALIASES,
  DISTRICT_ALIASES,
  STATE_ALIASES,
  cleanOfficeStem,
  getGazetteer,
  levenshtein,
  normalizeToken,
} from "./gazetteer.js";

const HOUSE_REGEX =
  /^(?:(?:flat|h\.?\s*no\.?|house\s*no\.?|door\s*no\.?|plot|shop|unit|bldg|building|room|apt|quarter|qtr|block|no\.?)\s+[a-z0-9][a-z0-9/\-]*|[a-z]-\d+[a-z0-9/\-]*|\d+[a-z]?\/\d+[a-z0-9/\-]*)(?=\s|,|$)/i;

function escapeRegExp(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function extractPin(text) {
  // Prefer explicit PIN prefix followed by 6 digits
  let match;
  const taggedRegex = /\bpin(?:\s*code)?\s*[-:]?\s*([1-9][0-9]{5})\b/gi;
  let lastTagged = null;
  while ((match = taggedRegex.exec(text)) !== null) {
    lastTagged = {
      pin: match[1],
      start: match.index,
      end: match.index + match[0].length,
    };
  }
  if (lastTagged) {
    const remaining = `${text.slice(0, lastTagged.start)} ${text.slice(lastTagged.end)}`.trim();
    return { pin: lastTagged.pin, remaining };
  }

  // Fallback: last standalone or letter-glued 6-digit Indian PIN
  const pinRegex = /(?:^|[^\d])([1-9][0-9]{5})(?!\d)/g;
  let lastMatch = null;
  while ((match = pinRegex.exec(text)) !== null) {
    const full = match[0];
    const offset = full.length - match[1].length;
    lastMatch = {
      pin: match[1],
      start: match.index + offset,
      end: match.index + full.length,
    };
  }
  if (!lastMatch) return { pin: null, remaining: text };

  // Strip optional "PIN -" / "-" immediately before PIN
  let prefixStart = lastMatch.start;
  const before = text.slice(0, prefixStart);
  const tagBefore = before.match(/(?:\bpin(?:\s*code)?[\s:-]*|[\s-]+)$/i);
  if (tagBefore && /pin|[-:]/i.test(tagBefore[0])) {
    prefixStart -= tagBefore[0].length;
  }
  const remaining = `${text.slice(0, prefixStart)} ${text.slice(lastMatch.end)}`.trim();
  return { pin: lastMatch.pin, remaining };
}

function extractPhraseFromSegments(
  text,
  candidates,
  maxWords,
  allowFuzzy = true,
  segmentsOnly = false
) {
  const segments = text
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  // 1. Check whole comma segments from right to left (exact, then fuzzy)
  for (let i = segments.length - 1; i >= 0; i--) {
    const normSeg = normalizeToken(segments[i]);
    if (!normSeg) continue;
    const hit = candidates.get(normSeg);
    if (hit) {
      const next = [...segments.slice(0, i), ...segments.slice(i + 1)].join(", ");
      return { canonical: hit, matched: segments[i], confidence: 1.0, remaining: next };
    }
  }

  if (allowFuzzy) {
    for (let i = segments.length - 1; i >= 0; i--) {
      const normSeg = normalizeToken(segments[i]);
      if (normSeg.length < 5) continue;
      let best = null;
      for (const [key, val] of candidates.entries()) {
        if (key.length < 5) continue;
        const d = levenshtein(normSeg, key, 2);
        if (d <= 2 && (!best || d < best.dist)) {
          best = { val, dist: d };
        }
      }
      if (best) {
        const next = [...segments.slice(0, i), ...segments.slice(i + 1)].join(", ");
        return {
          canonical: best.val,
          matched: segments[i],
          confidence: best.dist === 0 ? 1.0 : best.dist === 1 ? 0.9 : 0.85,
          remaining: next,
        };
      }
    }
  }

  // 2. Fallback: right-to-left n-gram word scan on remaining text (comma-free lines)
  if (segmentsOnly) return null;
  const words = text.split(/\s+/).filter(Boolean);
  for (let n = Math.min(maxWords, words.length); n >= 1; n--) {
    for (let i = words.length - n; i >= 0; i--) {
      const sliceWords = words.slice(i, i + n);
      const normSlice = normalizeToken(sliceWords.join(" "));
      if (!normSlice) continue;
      const hit = candidates.get(normSlice);
      if (hit) {
        const remaining = [...words.slice(0, i), ...words.slice(i + n)].join(" ");
        return { canonical: hit, matched: sliceWords.join(" "), confidence: 0.98, remaining };
      }
    }
  }

  if (allowFuzzy) {
    for (let n = Math.min(maxWords, words.length); n >= 1; n--) {
      for (let i = words.length - n; i >= 0; i--) {
        const sliceWords = words.slice(i, i + n);
        const normSlice = normalizeToken(sliceWords.join(" "));
        if (normSlice.length < 6) continue;
        let best = null;
        for (const [key, val] of candidates.entries()) {
          if (key.length < 6 || key.split(" ").length !== n) continue;
          const d = levenshtein(normSlice, key, 2);
          if (d <= 2 && (!best || d < best.dist)) {
            best = { val, dist: d };
          }
        }
        if (best) {
          const remaining = [...words.slice(0, i), ...words.slice(i + n)].join(" ");
          return {
            canonical: best.val,
            matched: sliceWords.join(" "),
            confidence: 0.82,
            remaining,
          };
        }
      }
    }
  }

  return null;
}

function buildStateCandidates(gaz) {
  const map = new Map();
  for (const s of gaz.stateNames) {
    map.set(s, s.toUpperCase());
  }
  for (const [alias, target] of STATE_ALIASES.entries()) {
    map.set(alias, target);
  }
  return map;
}

function buildDistrictCandidates(gaz, filterDistricts = null) {
  const map = new Map();
  if (filterDistricts) {
    for (const d of filterDistricts) {
      if (d !== "NA") map.set(normalizeToken(d), d);
    }
    for (const [alias, target] of DISTRICT_ALIASES.entries()) {
      if (filterDistricts.includes(target)) map.set(alias, target);
    }
    return map;
  }
  for (const d of gaz.districtNames) {
    map.set(d, d.toUpperCase());
  }
  for (const [alias, target] of DISTRICT_ALIASES.entries()) {
    map.set(alias, target);
  }
  return map;
}

function extractCity(text) {
  const map = new Map(CITY_ALIASES.map((c) => [c.pattern, c]));
  return extractPhraseFromSegments(text, map, 2, false);
}

function extractLocalityFromOffices(text, offices) {
  if (!offices || offices.length === 0) return null;
  const candidates = new Map();
  let maxWords = 1;
  for (const o of offices) {
    const stem = cleanOfficeStem(o.name);
    const norm = normalizeToken(stem);
    if (norm.length < 3) continue;
    maxWords = Math.max(maxWords, norm.split(" ").length);
    if (!candidates.has(norm)) candidates.set(norm, o.name);
  }
  return extractPhraseFromSegments(text, candidates, Math.min(maxWords, 5), true);
}

export function parseAddress(rawInput) {
  const gaz = getGazetteer();
  const text = String(rawInput ?? "").replace(/\s+/g, " ").trim();
  const issues = [];

  if (!text) {
    return {
      fields: {
        house: null,
        street: null,
        locality: null,
        city: null,
        district: null,
        state: null,
        pin: null,
      },
      confidence: {
        house: 0,
        street: 0,
        locality: 0,
        city: 0,
        district: 0,
        state: 0,
        pin: 0,
      },
      issues: ["Empty address input"],
    };
  }

  // 1. Extract PIN
  const { pin, remaining: afterPin } = extractPin(text);
  const pinEntry = pin ? gaz.pincodes[pin] || null : null;
  if (pin && !pinEntry) {
    issues.push(`PIN ${pin} was not found in the India Post directory`);
  }
  let working = afterPin;

  // 2. When PIN exists, resolve PIN's district/locality BEFORE generic state/city word scans
  // so multi-word districts/offices ("North Goa", "Rajkot Raiya Road", "Narmada Nagar") aren't sliced.
  const stateMap = buildStateCandidates(gaz);
  const distCandidates = pinEntry
    ? buildDistrictCandidates(gaz, pinEntry.districts)
    : buildDistrictCandidates(gaz, null);

  let stateMatch = extractPhraseFromSegments(working, stateMap, gaz.maxStateWords, false, true);
  if (stateMatch) working = stateMatch.remaining;

  let cityMatch = null;
  let districtMatch = null;
  let localityMatch = null;

  if (pinEntry) {
    // Resolve PIN's own districts (prefer exact segment match when PIN district equals a metro city name)
    const distWords = new Set(pinEntry.districts.map((d) => normalizeToken(d)));
    const distIsCity = CITY_ALIASES.some((c) => distWords.has(c.pattern));
    districtMatch = extractPhraseFromSegments(
      working,
      distCandidates,
      gaz.maxDistrictWords,
      true,
      distIsCity
    );
    if (districtMatch) working = districtMatch.remaining;

    cityMatch = extractCity(working);
    if (cityMatch) working = cityMatch.remaining;

    localityMatch = extractLocalityFromOffices(working, pinEntry.offices);
    if (localityMatch) working = localityMatch.remaining;

    if (!stateMatch) {
      stateMatch = extractPhraseFromSegments(working, stateMap, gaz.maxStateWords, true, false);
      if (stateMatch) working = stateMatch.remaining;
    }

    if (!districtMatch) {
      const allDistMap = buildDistrictCandidates(gaz, null);
      districtMatch = extractPhraseFromSegments(working, allDistMap, gaz.maxDistrictWords, false);
      if (districtMatch) working = districtMatch.remaining;
    }
  } else {
    if (!stateMatch) {
      stateMatch = extractPhraseFromSegments(working, stateMap, gaz.maxStateWords, true, false);
      if (stateMatch) working = stateMatch.remaining;
    }
    cityMatch = extractCity(working);
    if (cityMatch) working = cityMatch.remaining;

    districtMatch = extractPhraseFromSegments(working, distCandidates, gaz.maxDistrictWords, true);
    if (districtMatch) working = districtMatch.remaining;
  }

  // Reconcile State & PIN
  let state = null;
  let stateConf = 0;
  if (pinEntry && pinEntry.state !== "NA") {
    if (!stateMatch && cityMatch) {
      state = pinEntry.state;
      stateConf = cityMatch.canonical.state === pinEntry.state ? 0.96 : 0.9;
    } else if (!stateMatch) {
      state = pinEntry.state;
      stateConf = 0.92;
    } else if (stateMatch.canonical === pinEntry.state) {
      state = stateMatch.canonical;
      stateConf = stateMatch.confidence;
    } else {
      issues.push(
        `State conflict: address specifies ${stateMatch.canonical} while PIN ${pin} maps to ${pinEntry.state}`
      );
      state = stateMatch.canonical;
      stateConf = 0.5;
    }
  } else if (stateMatch) {
    state = stateMatch.canonical;
    stateConf = stateMatch.confidence;
  } else if (cityMatch) {
    state = cityMatch.canonical.state;
    stateConf = 0.88;
  }

  // Reconcile District & PIN
  let district = null;
  let districtConf = 0;
  if (pinEntry && pinEntry.districts.length > 0 && pinEntry.districts[0] !== "NA") {
    if (!districtMatch) {
      if (cityMatch && pinEntry.districts.includes(cityMatch.canonical.district)) {
        district = cityMatch.canonical.district;
        districtConf = 0.96;
      } else {
        district = pinEntry.districts[0];
        districtConf = 0.92;
      }
    } else if (pinEntry.districts.includes(districtMatch.canonical)) {
      district = districtMatch.canonical;
      districtConf = districtMatch.confidence;
    } else {
      issues.push(
        `District conflict: address specifies ${districtMatch.canonical} while PIN ${pin} maps to ${pinEntry.districts.join(", ")}`
      );
      district = districtMatch.canonical;
      districtConf = 0.5;
    }
  } else if (districtMatch) {
    district = districtMatch.canonical;
    districtConf = districtMatch.confidence;
  } else if (cityMatch) {
    district = cityMatch.canonical.district;
    districtConf = 0.85;
  }

  // 5. Locality result (resolved above when PIN exists)
  let locality = localityMatch ? localityMatch.canonical : null;
  let localityConf = localityMatch ? localityMatch.confidence : 0;

  // 6. Clean remaining segments -> extract House and Street
  working = working
    .replace(/^[\s,;-]+|[\s,;-]+$/g, "")
    .replace(/\s*,\s*,+\s*/g, ", ")
    .replace(/\s+/g, " ")
    .trim();

  let house = null;
  let houseConf = 0;
  const hMatch = working.match(HOUSE_REGEX);
  if (hMatch) {
    house = hMatch[0].trim();
    houseConf = 0.92;
    working = working.slice(hMatch[0].length).replace(/^[\s,;-]+/, "").trim();
  }

  const street = working.replace(/^[\s,;-]+|[\s,;-]+$/g, "").trim() || null;
  const streetConf = street ? 0.88 : 0;
  const city = cityMatch ? cityMatch.canonical.city : null;
  const cityConf = city ? cityMatch.confidence : 0;
  const pinConf = pin ? (pinEntry ? 1.0 : 0.4) : 0;

  // Cleanup any literal duplicate district word leftover in street if district matched partially
  void escapeRegExp;

  return {
    fields: {
      house,
      street,
      locality,
      city,
      district,
      state,
      pin,
    },
    confidence: {
      house: houseConf,
      street: streetConf,
      locality: localityConf,
      city: cityConf,
      district: districtConf,
      state: stateConf,
      pin: pinConf,
    },
    issues,
  };
}
