import { computeStockStatus, needsRestock } from './stock-status.js';

describe('computeStockStatus', () => {
  it('classifies STATUS-mode products directly', () => {
    expect(
      computeStockStatus({
        countMethod: 'STATUS',
        currentStatus: 'NORMAL',
        currentQty: null,
        minQty: null,
      }),
    ).toBe('NORMAL');
    expect(
      computeStockStatus({
        countMethod: 'STATUS',
        currentStatus: 'LOW',
        currentQty: null,
        minQty: null,
      }),
    ).toBe('LOW');
    expect(
      computeStockStatus({
        countMethod: 'STATUS',
        currentStatus: 'OUT_OF_STOCK',
        currentQty: null,
        minQty: null,
      }),
    ).toBe('OUT_OF_STOCK');
  });

  it('classifies QUANTITY-mode products by minQty thresholds', () => {
    expect(
      computeStockStatus({
        countMethod: 'QUANTITY',
        currentStatus: null,
        currentQty: 11,
        minQty: 10,
      }),
    ).toBe('NORMAL');
    expect(
      computeStockStatus({
        countMethod: 'QUANTITY',
        currentStatus: null,
        currentQty: 10,
        minQty: 10,
      }),
    ).toBe('NORMAL');
    expect(
      computeStockStatus({
        countMethod: 'QUANTITY',
        currentStatus: null,
        currentQty: 9,
        minQty: 10,
      }),
    ).toBe('LOW');
    expect(
      computeStockStatus({
        countMethod: 'QUANTITY',
        currentStatus: null,
        currentQty: 0,
        minQty: 10,
      }),
    ).toBe('OUT_OF_STOCK');
    expect(
      computeStockStatus({
        countMethod: 'QUANTITY',
        currentStatus: null,
        currentQty: 0,
        minQty: 0,
      }),
    ).toBe('OUT_OF_STOCK');
  });

  it('reports needsRestock when effective status is not NORMAL', () => {
    expect(
      needsRestock({
        countMethod: 'QUANTITY',
        currentStatus: null,
        currentQty: 12,
        minQty: 6,
      }),
    ).toBe(false);
    expect(
      needsRestock({
        countMethod: 'QUANTITY',
        currentStatus: null,
        currentQty: 6,
        minQty: 6,
      }),
    ).toBe(false);
    expect(
      needsRestock({
        countMethod: 'QUANTITY',
        currentStatus: null,
        currentQty: 5,
        minQty: 6,
      }),
    ).toBe(true);
    expect(
      needsRestock({
        countMethod: 'STATUS',
        currentStatus: 'LOW',
        currentQty: null,
        minQty: null,
      }),
    ).toBe(true);
  });
});
