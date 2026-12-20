import { END_DATE, isReleaseNoteDue, markReleaseNoteSeen } from './releaseNote';

const endDate = new Date(END_DATE);
const beforeEnd = new Date(endDate.getTime() - 1);
const afterEnd = new Date(endDate.getTime() + 1);

describe('releaseNote', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('is due before the end date', () => {
    expect(isReleaseNoteDue(beforeEnd)).toBe(true);
  });

  it('is not due on the end date', () => {
    expect(isReleaseNoteDue(endDate)).toBe(false);
  });

  it('is not due after the end date', () => {
    expect(isReleaseNoteDue(afterEnd)).toBe(false);
  });

  it('is not due once it has been seen', () => {
    markReleaseNoteSeen();

    expect(isReleaseNoteDue(beforeEnd)).toBe(false);
  });
});
