// The one place that decides where market data comes from.
//
// Today every function returns SAMPLE data. To go live, pick a provider, store its key as a
// Cloudflare secret (e.g. `DATA_API_KEY`), and fill in the matching function below. The pages
// don't need to change: they only rely on the shapes returned here (see README, "API").

import { sampleMarkets, sampleHeatmap, sampleHistory, sampleAnnualReturns } from '../../public/shared/sample.js';

function hasProvider(env) {
  return Boolean(env && env.DATA_API_KEY);
}

function stamp(data, sample) {
  return { ...data, sample, asOf: new Date().toISOString() };
}

export async function getMarkets(env, period) {
  if (hasProvider(env)) {
    // TODO(provider): quotes + intraday/period history for the nine indicators,
    // plus S&P 500 sector performance.
  }
  return stamp(sampleMarkets(period), true);
}

export async function getHeatmap(env, index, period) {
  if (hasProvider(env)) {
    // TODO(provider): index constituents with weights, and each one's % change over the period.
  }
  return stamp(sampleHeatmap(index, period), true);
}

export async function getHistory(env, sym, period, change) {
  if (hasProvider(env)) {
    // TODO(provider): price history for one ticker over the period, as % change from the start.
  }
  return stamp({ sym, period, series: sampleHistory(sym, period, change) }, true);
}

export async function getAnnualReturns(env) {
  // Annual returns change once a year, so they will live in a data file (public/data) once real
  // figures are sourced. Until then this serves the sample set.
  return sampleAnnualReturns();
}
