import { patientSchema, templateSchema } from '../src/utils/validators';

describe('validators', () => {
  test('patientSchema requires name >= 2 chars and validates optional phone', () => {
    expect(
      patientSchema.safeParse({ name: 'A', phone: '', note: '' }).success,
    ).toBe(false);

    expect(
      patientSchema.safeParse({
        name: 'Rahul Sharma',
        phone: '+91 98765 43210',
        note: 'Fasting sample',
      }).success,
    ).toBe(true);

    expect(
      patientSchema.safeParse({
        name: 'Rahul Sharma',
        phone: '123',
        note: '',
      }).success,
    ).toBe(false);

    expect(
      patientSchema.safeParse({
        name: 'Rahul Sharma',
        phone: '',
        note: '',
      }).success,
    ).toBe(true);
  });

  test('templateSchema requires valid name', () => {
    expect(
      templateSchema.safeParse({ name: 'Blood Test', description: '' }).success,
    ).toBe(true);
    expect(
      templateSchema.safeParse({ name: ' ', description: '' }).success,
    ).toBe(false);
  });
});
