/**
 * Pluggable stock valuation data source contract.
 * Implementations return point-in-time observations and never choose dates after asOf.
 * @typedef {{ isin: string, symbol: string, asOf: string }} ValuationRequest
 * @typedef {{ symbol: string, pe: number|null, pb: number|null, observationDate: string, source: string, retrievedAt: string }} StockValuationObservation
 */
export class StockValuationProvider {
  /** @param {ValuationRequest} _request */
  async getLatestOnOrBefore(_request) {
    throw new Error('StockValuationProvider.getLatestOnOrBefore must be implemented');
  }
}
