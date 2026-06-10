/**
 * Backend Password Hashing Utilities
 * Node.js module using bcrypt for secure password hashing
 */

import bcrypt from "bcrypt";

const SALT_ROUNDS = 10;

/**
 * Hashes a password using bcrypt
 * @param password Plain text password
 * @returns Hashed password (Promise)
 */
export async function hashPassword(password) {
  try {
    return await bcrypt.hash(password, SALT_ROUNDS);
  } catch (error) {
    throw new Error(`Password hashing failed: ${error.message}`);
  }
}

/**
 * Verifies a plain password against a hash
 * @param password Plain text password
 * @param hash Hashed password
 * @returns true if password matches hash
 */
export async function verifyPassword(password, hash) {
  try {
    return await bcrypt.compare(password, hash);
  } catch (error) {
    throw new Error(`Password verification failed: ${error.message}`);
  }
}
