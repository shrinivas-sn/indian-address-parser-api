import {
  DISTRICT_ALIASES,
  STATE_ALIASES,
  getGazetteer,
  normalizeToken,
} from "./gazetteer.js";

function normalizeStateInput(state) {
  const norm = normalizeToken(state);
  if (!norm) return "";
  return STATE_ALIASES.get(norm) || norm.toUpperCase();
}

function normalizeDistrictInput(district) {
  const norm = normalizeToken(district);
  if (!norm) return "";
  return DISTRICT_ALIASES.get(norm) || norm.toUpperCase();
}

export function validateAddress({ pin, district, state } = {}) {
  const gaz = getGazetteer();
  const cleanPin = String(pin ?? "").trim();
  const pinEntry = /^[1-9][0-9]{5}$/.test(cleanPin) ? gaz.pincodes[cleanPin] || null : null;

  const givenState = normalizeStateInput(state);
  const givenDistrict = normalizeDistrictInput(district);

  if (!pinEntry) {
    const suggestions = [];
    if (givenDistrict && givenState) {
      const distPins = gaz.places.districts[normalizeToken(givenDistrict)] || [];
      for (const candidatePin of distPins) {
        const entry = gaz.pincodes[candidatePin];
        if (entry && entry.state === givenState) {
          suggestions.push({
            pin: candidatePin,
            state: entry.state,
            district: entry.districts[0],
            sample_office: entry.offices[0]?.name || null,
          });
          if (suggestions.length >= 5) break;
        }
      }
    } else if (givenDistrict) {
      const distPins = gaz.places.districts[normalizeToken(givenDistrict)] || [];
      for (const candidatePin of distPins.slice(0, 5)) {
        const entry = gaz.pincodes[candidatePin];
        if (entry) {
          suggestions.push({
            pin: candidatePin,
            state: entry.state,
            district: entry.districts[0],
            sample_office: entry.offices[0]?.name || null,
          });
        }
      }
    }
    return {
      pin: cleanPin || null,
      pin_exists: false,
      district_matches: false,
      state_matches: false,
      deliverable: false,
      suggestions,
    };
  }

  const deliverable = pinEntry.offices.some(
    (o) => String(o.delivery || "").toLowerCase() === "delivery"
  );
  const stateMatches = givenState ? pinEntry.state === givenState : true;
  const districtMatches = givenDistrict
    ? pinEntry.districts.some((d) => normalizeDistrictInput(d) === givenDistrict)
    : true;

  const suggestions = [];
  if (!stateMatches || !districtMatches) {
    suggestions.push({
      pin: cleanPin,
      state: pinEntry.state,
      district: pinEntry.districts[0],
      districts: pinEntry.districts,
      sample_office: pinEntry.offices[0]?.name || null,
    });
    if (givenDistrict) {
      const altPins = gaz.places.districts[normalizeToken(givenDistrict)] || [];
      for (const candidatePin of altPins) {
        const entry = gaz.pincodes[candidatePin];
        if (entry && (!givenState || entry.state === givenState)) {
          suggestions.push({
            pin: candidatePin,
            state: entry.state,
            district: entry.districts[0],
            sample_office: entry.offices[0]?.name || null,
          });
          break;
        }
      }
    }
  }

  return {
    pin: cleanPin,
    pin_exists: true,
    district_matches: districtMatches,
    state_matches: stateMatches,
    deliverable,
    suggestions,
  };
}
