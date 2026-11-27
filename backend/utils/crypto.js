const crypto = require("crypto");
const jwt = require("jsonwebtoken");
/**
 * Generates a random cryptographic salt.
 * @returns {string} Hex encoded salt
 */
function generateSalt() {
  return crypto.randomBytes(16).toString("hex");
}

/**
 * Hashes a plaintext password using scrypt with salt.
 * @param {string} password
 * @param {string} salt
 * @returns {string} Hex encoded hash
 */
function hashPassword(password, salt) {
  return crypto.scryptSync(password, salt, 64).toString("hex");
}

/**
 * Verifies if candidate password matches stored hash using timingSafeEqual to prevent timing attacks.
 * @param {string} candidatePassword
 * @param {string} storedHash
 * @param {string} salt
 * @returns {boolean}
 */
function verifyPassword(candidatePassword, storedHash, salt) {
  try {
    const candidateHash = hashPassword(candidatePassword, salt);
    const candidateBuffer = Buffer.from(candidateHash, "hex");
    const storedBuffer = Buffer.from(storedHash, "hex");
    if (candidateBuffer.length !== storedBuffer.length) {
      return false;
    }
    return crypto.timingSafeEqual(candidateBuffer, storedBuffer);
  } catch (err) {
    return false;
  }
}

/**
 * Generates a secure random session token.
 * @returns {string}
 */
function generateToken(userId) {
  return jwt.sign({ userId }, process.env.JWT_SECRET, { expiresIn: "7d" });
}

/**
 * Generates a unique UUID v4.
 * @returns {string}
 */
function generateId() {
  return crypto.randomUUID();
}

module.exports = {
  generateSalt,
  hashPassword,
  verifyPassword,
  generateToken,
  generateId,
};
