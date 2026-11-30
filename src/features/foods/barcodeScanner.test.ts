import { describe, expect, it } from 'vitest';
import { cleanBarcode } from './barcodeScanner';

describe('cleanBarcode', () => {
  it('accepte EAN-13, EAN-8 et UPC-A', () => {
    expect(cleanBarcode('4000000000013')).toBe('4000000000013');
    expect(cleanBarcode('96385074')).toBe('96385074');
    expect(cleanBarcode('036000291452')).toBe('036000291452');
  });
  it('refuse les longueurs improbables', () => {
    expect(cleanBarcode('12345')).toBeNull();
    expect(cleanBarcode('')).toBeNull();
  });
});
