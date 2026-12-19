const crypto = require('node:crypto');

const ALPHABET = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
const CODE_LENGTH = 7;
const ACCEPTED_BYTE_LIMIT = Math.floor(256 / ALPHABET.length) * ALPHABET.length;

function generateShortCode(randomBytes = crypto.randomBytes) {
  let code = '';

  while (code.length < CODE_LENGTH) {
    const bytesNeeded = CODE_LENGTH - code.length;
    const bytes = randomBytes(Math.max(bytesNeeded, 8));

    for (const byte of bytes) {
      if (byte < ACCEPTED_BYTE_LIMIT) {
        code += ALPHABET[byte % ALPHABET.length];
        if (code.length === CODE_LENGTH) {
          break;
        }
      }
    }
  }

  return code;
}

module.exports = { generateShortCode, ALPHABET, CODE_LENGTH };
