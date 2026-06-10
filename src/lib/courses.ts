// Shared list of courses/programs used across the admin UI.
// Update this list with the courses you want the "Department / Program" dropdown
// to show when creating users.

export const COURSES: { code: string; name: string }[] = [
  { code: "BSAIS", name: "BS in Accounting Information System (BSAIS)" },
  { code: "BSTM", name: "BS in Tourism Management (BSTM)" },
  { code: "BSPA", name: "BS in Public Administration (BSPA)" },
  { code: "BSENT", name: "BS in Entrepreneurship (BS Entrep)" },
  { code: "BSTLE", name: "BS in Technology and Livelihood Education (BSTLE)" },
];

// Example: to customize, replace or extend the array above with the courses
// you want to appear in the dropdown.
