import { LANGUAGES } from '../../../i18n/rtl';
import { BOOT_ERROR_COPY } from '../errorCopy';

test('the boot error speaks every app language, English first', () => {
  expect(BOOT_ERROR_COPY.map((c) => c.language)).toEqual([...LANGUAGES]);
  for (const c of BOOT_ERROR_COPY) {
    expect(c.title.trim()).not.toBe('');
    expect(c.body.trim()).not.toBe('');
  }
  expect(BOOT_ERROR_COPY[1].title).toMatch(/[؀-ۿ]/);
});
