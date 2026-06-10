/**
 * Registration Wizard Store
 * Manages multi-step registration form state and persistence
 */

export type RegistrationStep = 1 | 2 | 3 | 4;
export type RegistrationStatus = "draft" | "pending_approval" | "approved" | "rejected";

export interface WizardFormData {
  // Step 1: Personal Information
  studentId: string;
  firstName: string;
  middleName: string;
  lastName: string;
  gender: string;
  dob: string;
  civilStatus: string;
  nationality: string;
  
  // Step 2: Contact Information
  email: string;
  mobileNumber: string;
  homeAddress: string;
  city: string;
  province: string;
  zipCode: string;
  
  parentName: string;
  parentRelationship: string;
  parentContact: string;
  
  // Step 3: Academic Information
  program: string;
  yearLevel: string;
  semester: string;
  academicYear: string;
  previousSchool: string;
  
  // Final step: Certification / acknowledgment
  documentsAcknowledged: boolean;
  
  // Meta
  currentStep: RegistrationStep;
  completedSteps: RegistrationStep[];
  registrationStatus: RegistrationStatus;
}

const STORAGE_KEY = "bwest:registration-wizard";
const DEFAULT_ACADEMIC_YEAR = `${new Date().getFullYear()}-${new Date().getFullYear() + 1}`;

export function getDefaultFormData(): WizardFormData {
  return {
    studentId: "",
    firstName: "",
    middleName: "",
    lastName: "",
    gender: "",
    dob: "",
    civilStatus: "Single",
    nationality: "Filipino",
    
    email: "",
    mobileNumber: "",
    homeAddress: "",
    city: "",
    province: "",
    zipCode: "",
    
    parentName: "",
    parentRelationship: "",
    parentContact: "",
    
    program: "",
    yearLevel: "1st Year",
    semester: "1st Semester",
    academicYear: DEFAULT_ACADEMIC_YEAR,
    previousSchool: "",
    
    documentsAcknowledged: false,
    
    currentStep: 1,
    completedSteps: [],
    registrationStatus: "draft",
  };
}

export function saveWizardProgress(data: WizardFormData): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch (e) {
    console.error("Failed to save wizard progress:", e);
  }
}

export function loadWizardProgress(): WizardFormData | null {
  if (typeof window === "undefined") return null;
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (!stored) return null;
    const parsed = JSON.parse(stored);
    return {
      ...getDefaultFormData(),
      ...parsed,
    };
  } catch (e) {
    console.error("Failed to load wizard progress:", e);
    return null;
  }
}

export function clearWizardProgress(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch (e) {
    console.error("Failed to clear wizard progress:", e);
  }
}

export function markStepAsCompleted(step: RegistrationStep, data: WizardFormData): WizardFormData {
  const updated = { ...data };
  if (!updated.completedSteps.includes(step)) {
    updated.completedSteps = [...updated.completedSteps, step].sort();
  }
  return updated;
}

export function validateStep(step: RegistrationStep, data: WizardFormData): string[] {
  const errors: string[] = [];
  
  switch (step) {
    case 1: // Personal Information
      if (!data.firstName.trim()) errors.push("First Name is required");
      if (!data.lastName.trim()) errors.push("Last Name is required");
      if (!data.gender) errors.push("Gender is required");
      if (!data.dob) errors.push("Date of Birth is required");
      if (!data.civilStatus) errors.push("Civil Status is required");
      if (!data.nationality.trim()) errors.push("Nationality is required");
      break;
      
    case 2: // Contact Information
      if (!data.email.trim()) errors.push("Email Address is required");
      if (!data.email.includes("@")) errors.push("Email Address is invalid");
      if (!data.mobileNumber.trim()) errors.push("Mobile Number is required");
      if (data.mobileNumber.length < 7) errors.push("Mobile Number must be at least 7 digits");
      if (!data.homeAddress.trim()) errors.push("Home Address is required");
      if (!data.parentName.trim()) errors.push("Parent/Guardian Name is required");
      if (!data.parentRelationship) errors.push("Parent/Guardian Relationship is required");
      if (!data.parentContact.trim()) errors.push("Parent/Guardian Contact is required");
      break;
      
    case 3: // Academic Information
      if (!data.program) errors.push("Program/Course is required");
      if (!data.yearLevel) errors.push("Year Level is required");
      if (!data.semester) errors.push("Semester is required");
      break;
    case 4: // Review & Submit (certification)
      if (!data.documentsAcknowledged) {
        errors.push("You must certify that the information is true and correct");
      }
      break;
  }
  
  return errors;
}

/**
 * Get progress percentage for the wizard
 * Returns a value between 0-100
 */
export function getProgressPercentage(data: WizardFormData): number {
  return (data.completedSteps.length / 4) * 100;
}

/**
 * Check if all required steps are completed
 */
export function isRegistrationComplete(data: WizardFormData): boolean {
  return data.completedSteps.length === 4 && data.documentsAcknowledged;
}
