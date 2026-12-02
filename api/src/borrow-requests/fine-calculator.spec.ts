import { calculateFine } from './fine-calculator';

describe('calculateFine', () => {
  const due = new Date('2026-01-10T00:00:00.000Z');

  it('charges nothing for a return before the due time', () => {
    expect(calculateFine(due, new Date('2026-01-09T00:00:00.000Z'))).toBe(0);
  });

  it('charges nothing for a return exactly on time', () => {
    expect(calculateFine(due, new Date('2026-01-10T00:00:00.000Z'))).toBe(0);
  });

  it('charges one day for any started late period', () => {
    expect(calculateFine(due, new Date('2026-01-10T00:00:00.001Z'))).toBe(10);
  });

  it('charges for three full days late', () => {
    expect(calculateFine(due, new Date('2026-01-13T00:00:00.000Z'))).toBe(30);
  });

  it('supports a different daily rate', () => {
    expect(calculateFine(due, new Date('2026-01-12T00:00:00.000Z'), 5)).toBe(10);
  });

  it('rejects invalid dates and negative rates', () => {
    expect(() => calculateFine(new Date('invalid'), due)).toThrow(RangeError);
    expect(() => calculateFine(due, due, -1)).toThrow(RangeError);
  });
});
