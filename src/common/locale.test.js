import { getDateTimeStringLocale } from './locale';

describe('getDateTimeStringLocale', () => {
  it('keeps the real year of a past date', () => {
    expect(getDateTimeStringLocale('2021-03-14T10:30:00.000Z')).toContain(
      '2021'
    );
  });

  // regression: a future year used to be rewritten to the current year, which
  // made date-filtered capture lists look like the filter had been ignored
  it('keeps the real year of a future date', () => {
    expect(getDateTimeStringLocale('2124-09-08T05:07:00.000Z')).toContain(
      '2124'
    );
  });
});
