// Reason-aware offer engine. The single biggest lever on save rate is showing the
// RIGHT save for the reason someone is leaving. A "too expensive" subscriber wants a
// discount; a "too much product" subscriber wants it less often; a "taking a break"
// subscriber wants a pause or skip. We rank offers per reason and filter to the ones
// the merchant turned on.

// Canonical cancel reasons shown in the intercept (keep in sync with the storefront).
export const CANCEL_REASONS = [
  { key: "too_expensive", label: "Too expensive" },
  { key: "too_much", label: "Getting too much / too often" },
  { key: "break", label: "Need to take a break" },
  { key: "not_using", label: "Not using it enough" },
  { key: "alternative", label: "Found an alternative" },
  { key: "other", label: "Something else" },
];

// Per-reason ranked offer preference. First match that's enabled wins the top slot.
const REASON_PRIORITY = {
  too_expensive: ["discount", "swap", "skip", "pause", "frequency"],
  too_much: ["frequency", "skip", "pause", "discount", "swap"],
  break: ["pause", "skip", "frequency", "discount", "swap"],
  not_using: ["frequency", "skip", "pause", "discount", "swap"],
  alternative: ["discount", "swap", "pause", "skip", "frequency"],
  other: ["pause", "discount", "skip", "frequency", "swap"],
  default: ["pause", "discount", "skip", "frequency", "swap"],
};

// Human labels for each offer, given the merchant's settings.
function offerLabel(type, settings) {
  switch (type) {
    case "pause":
      return {
        type,
        title: `Pause instead`,
        desc: `Take a ${settings.pauseMaxCycles}-cycle break. Nothing ships, nothing's charged.`,
        emoji: "⏸️",
      };
    case "discount":
      return {
        type,
        title: `Stay for ${settings.discountPercent}% off`,
        desc: `Keep everything the same, at a lower price for your next few orders.`,
        emoji: "🏷️",
      };
    case "swap":
      return {
        type,
        title: `Switch to a cheaper plan`,
        desc: `Same great products on a lighter plan that costs less.`,
        emoji: "🔁",
      };
    case "skip":
      return {
        type,
        title: `Skip your next order`,
        desc: `Got too much on hand? Skip the next one and pick up right after.`,
        emoji: "⏭️",
      };
    case "frequency":
      return {
        type,
        title: `Get it less often`,
        desc: `Switch to every ${settings.frequencyTargetDays} days so it doesn't pile up.`,
        emoji: "🗓️",
      };
    default:
      return null;
  }
}

function enabledMap(settings) {
  return {
    pause: settings.offerPause,
    discount: settings.offerDiscount,
    swap: settings.offerSwap,
    skip: settings.offerSkip,
    frequency: settings.offerFrequency,
  };
}

// Returns offers ranked best-first for this reason, filtered to enabled ones,
// capped to `max` so the customer isn't overwhelmed.
export function offersForReason(settings, reasonKey, max = 3) {
  const on = enabledMap(settings);
  const order = REASON_PRIORITY[reasonKey] || REASON_PRIORITY.default;
  const ranked = order.filter((type) => on[type]);
  return ranked
    .slice(0, max)
    .map((type) => offerLabel(type, settings))
    .filter(Boolean);
}

// All enabled offers (used when no reason is given).
export function allEnabledOffers(settings, max = 3) {
  return offersForReason(settings, "default", max);
}
