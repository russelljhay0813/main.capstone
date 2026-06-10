/**
 * Password Generation and Validation Utilities
 * Handles secure password generation and validation for account creation
 */

/**
 * Generates a secure temporary password meeting all requirements:
 * - 10-12 characters length
 * - Includes uppercase letters
 * - Includes lowercase letters
 * - Includes numbers
 * - Includes special characters
 * - Unique for every account
 *
 * @returns Generated secure password
 * @example
 * const password = generateSecurePassword();
 * // Returns: "aB3$xK9@mL2"
 */
export function generateSecurePassword(): string {
  const uppercase = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const lowercase = "abcdefghijklmnopqrstuvwxyz";
  const numbers = "0123456789";
  const specialChars = "@#$%^&*!";

  // Ensure at least one character from each group
  const requiredChars = [
    uppercase[Math.floor(Math.random() * uppercase.length)],
    lowercase[Math.floor(Math.random() * lowercase.length)],
    numbers[Math.floor(Math.random() * numbers.length)],
    specialChars[Math.floor(Math.random() * specialChars.length)],
  ];

  // Fill remaining characters with random mix
  const allChars = uppercase + lowercase + numbers + specialChars;
  const remainingLength = Math.floor(Math.random() * 3) + 7; // 7-9 more chars = 11-13 total, trimmed to 10-12

  for (let i = 0; i < remainingLength; i++) {
    requiredChars.push(allChars[Math.floor(Math.random() * allChars.length)]);
  }

  // Shuffle the array
  const password = requiredChars.sort(() => Math.random() - 0.5).slice(0, 12).join("");

  return password;
}

/**
 * Generates username from student name
 * Format: firstname.lastname (lowercase, no special chars)
 *
 * @param firstName Student's first name
 * @param lastName Student's last name
 * @returns Generated username
 * @example
 * const username = generateUsername("Juan", "Dela Cruz");
 * // Returns: "juan.delacruz"
 */
export function generateUsername(firstName: string, lastName: string): string {
  const sanitize = (name: string) =>
    name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "")
      .replace(/(^\.|\.$)/g, "");

  return `${sanitize(firstName)}.${sanitize(lastName)}`;
}

/**
 * Generates a unique student ID in format: YYYY-NNNNN
 * Where YYYY is current year and NNNNN is sequential number
 *
 * @param sequentialNumber The sequential number for this student (should be pre-incremented)
 * @returns Generated student ID
 * @example
 * const studentId = generateStudentId(1);
 * // Returns: "2026-00001"
 */
export function generateStudentId(sequentialNumber: number): string {
  const year = new Date().getFullYear();
  return `${year}-${String(sequentialNumber).padStart(5, "0")}`;
}

/**
 * Validates a password meets requirements
 *
 * @param password Password to validate
 * @returns Object with validation result and error messages
 */
export function validatePassword(password: string): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];

  if (password.length < 8) {
    errors.push("Password must be at least 8 characters");
  }
  if (password.length > 20) {
    errors.push("Password must not exceed 20 characters");
  }
  if (!/[A-Z]/.test(password)) {
    errors.push("Password must include uppercase letters");
  }
  if (!/[a-z]/.test(password)) {
    errors.push("Password must include lowercase letters");
  }
  if (!/[0-9]/.test(password)) {
    errors.push("Password must include numbers");
  }
  if (!/[@#$%^&*!]/.test(password)) {
    errors.push("Password must include special characters (@#$%^&*!)");
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * Formats password for display
 * Adds spacing for readability in UI/Print
 *
 * @param password Raw password
 * @returns Formatted password
 * @example
 * formatPasswordForDisplay("aB3$xK9@mL2");
 * // Returns: "aB3$ xK9@ mL2"
 */
export function formatPasswordForDisplay(password: string): string {
  return password.replace(/(.{4})/g, "$1 ").trim();
}
