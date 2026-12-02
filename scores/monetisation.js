/**
 * Monetisation switches for Harbourline.
 * Both slots stay hidden until you set enabled to true.
 * Bookmaker offers should be licensed operators (for example Cyprus National
 * Betting Authority, Class B) with your CPA or revenue-share tracking links.
 * No odds are shown, and nothing here opens a popup.
 */
export const MONETISATION = {
  ads: {
    enabled: false,
  },
  bookmaker: {
    enabled: false,
    offers: [],
  },
};
