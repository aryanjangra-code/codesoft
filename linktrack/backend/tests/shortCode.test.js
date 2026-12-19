const { generateShortCode, ALPHABET, CODE_LENGTH } = require('../src/services/shortCode.service');

describe('short code generation', () => {
  test('generates seven base62 characters using the injected random byte source', () => {
    const randomBytes = jest.fn(() => Buffer.from([255, 0, 1, 2, 3, 4, 5, 6, 7]));
    const code = generateShortCode(randomBytes);

    expect(randomBytes).toHaveBeenCalledTimes(1);
    expect(code).toBe('0123456');
    expect(code).toHaveLength(CODE_LENGTH);
    expect([...code].every((character) => ALPHABET.includes(character))).toBe(true);
  });

  test('discards byte values that would create modulo bias', () => {
    const randomBytes = jest
      .fn()
      .mockReturnValueOnce(Buffer.from([248, 249, 250, 251, 252, 253, 254, 255]))
      .mockReturnValueOnce(Buffer.from([10, 11, 12, 13, 14, 15, 16]));
    const code = generateShortCode(randomBytes);

    expect(code).toBe('abcdefg');
    expect(randomBytes).toHaveBeenCalledTimes(2);
  });
});
