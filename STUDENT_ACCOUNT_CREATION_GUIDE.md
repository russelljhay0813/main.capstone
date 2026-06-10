# Student Account Creation Module - Implementation Guide

## Overview

This module provides a complete system for administrators to create student accounts with automatically generated secure credentials. It includes password hashing, first-login password change enforcement, and a comprehensive credential display interface.

## Architecture

### Component Structure

```
User Account Creation Module
├── Backend API Endpoints
│   ├── POST /api/students/account-creation (Create account with credentials)
│   ├── POST /api/students/change-password (Change password on first login)
│   └── POST /api/students/validate-login (Validate login credentials)
├── Frontend Components
│   ├── StudentCredentialsDialog (Display generated credentials)
│   ├── FirstLoginPasswordChange (Force password change on first login)
│   └── Admin User Management (admin.users.tsx)
└── Utilities
    ├── password-utils.ts (Client-side password utilities)
    └── backend/password-utils.js (Server-side hashing)
```

## Database Schema Updates

### Students Table Additions

The following columns were added to support account creation:

```sql
username TEXT UNIQUE           -- Generated username for login
password_hash TEXT            -- Bcrypt hashed password
first_login_required INTEGER DEFAULT 0  -- Flag for forcing password change
```

### Users Table

Already exists and stores system user accounts with fields:
- id, name, email, username, password, role, status, department, createdAt

## API Endpoints

### 1. Create Student Account
**Endpoint:** `POST /api/students/account-creation`

**Purpose:** Create a new student account with auto-generated credentials

**Request Body:**
```json
{
  "firstName": "Juan",
  "lastName": "Dela Cruz",
  "middleName": "Santos",
  "email": "juan@example.com",
  "program_code": "BSAIS",
  "year_level": "1"
}
```

**Response:**
```json
{
  "success": true,
  "studentId": "2026-00001",
  "username": "juan.delacruz",
  "tempPassword": "aB3$xK9@mL2",
  "email": "juan@example.com",
  "firstName": "Juan",
  "lastName": "Dela Cruz",
  "program_code": "BSAIS",
  "year_level": "1",
  "message": "Student account created successfully. Credentials are ready to use."
}
```

**Features:**
- Automatically generates Student ID (YYYY-NNNNN format)
- Generates unique username from name
- Creates 10-12 character secure password with:
  - Uppercase letters
  - Lowercase letters
  - Numbers
  - Special characters (@#$%^&*!)
- Hashes password with bcrypt before storage
- Sets `first_login_required = 1`

### 2. Change Password (First Login)
**Endpoint:** `POST /api/students/change-password`

**Purpose:** Allow students to change password on first login

**Request Body:**
```json
{
  "studentId": "2026-00001",
  "currentPassword": "aB3$xK9@mL2",
  "newPassword": "NewP@ssw0rd123"
}
```

**Response:**
```json
{
  "success": true,
  "message": "Password changed successfully. You can now access your dashboard."
}
```

**Features:**
- Verifies current password using bcrypt
- Validates new password requirements
- Updates password hash and clears first-login flag
- Returns success confirmation

### 3. Validate Login
**Endpoint:** `POST /api/students/validate-login`

**Purpose:** Validate student credentials and check if password change is required

**Request Body:**
```json
{
  "usernameOrEmail": "juan.delacruz",
  "password": "aB3$xK9@mL2"
}
```

**Response:**
```json
{
  "success": true,
  "studentId": "2026-00001",
  "requiresPasswordChange": true,
  "message": "Please change your password to continue"
}
```

## Frontend Components

### StudentCredentialsDialog Component

**Location:** `src/components/StudentCredentialsDialog.tsx`

**Purpose:** Display and manage newly created credentials

**Features:**
- **Display Credentials:** Shows student ID, username, and temporary password
- **Copy to Clipboard:** Individual copy buttons for each credential
- **Copy All:** Copies all credentials in formatted text
- **Print:** Generates printable credentials document with school letterhead
- **Send Email:** Opens email client with pre-formatted credential message

**Usage:**
```tsx
<StudentCredentialsDialog
  isOpen={showCredentials}
  credentials={credentials}
  onClose={() => setShowCredentials(false)}
/>
```

### FirstLoginPasswordChange Component

**Location:** `src/components/FirstLoginPasswordChange.tsx`

**Purpose:** Force password change on first login

**Features:**
- Modal dialog that cannot be dismissed without changing password
- Password strength indicator (5-level scale)
- Real-time password requirement validation
- Shows/hide password toggles
- Visual feedback for requirement compliance
- Validates password matches before submission

**Usage:**
```tsx
{firstLoginRequired && (
  <FirstLoginPasswordChange
    studentId={studentId}
    onPasswordChanged={() => {
      // Proceed to dashboard
    }}
  />
)}
```

### Admin User Management Page

**Location:** `src/routes/dashboard/admin.users.tsx`

**Enhancements:**
- New "Create Student Account" button (green highlight)
- Dedicated student account creation dialog
- Integration with account creation API
- Automatic display of credentials dialog after account creation
- User list integration showing created accounts

## Utility Functions

### Client-Side (src/lib/password-utils.ts)

**generateSecurePassword()** - Generates 10-12 char password with all requirement types

**generateUsername(firstName, lastName)** - Creates lowercase username from names

**generateStudentId(sequentialNumber)** - Creates YYYY-NNNNN format student ID

**validatePassword(password)** - Validates password meets all requirements

**formatPasswordForDisplay(password)** - Formats password for UI/printing

### Server-Side (backend/password-utils.js)

**hashPassword(password)** - Hashes password using bcrypt (10 salt rounds)

**verifyPassword(password, hash)** - Verifies password against bcrypt hash

## Password Requirements

All generated passwords must meet these requirements:

- ✓ 8-12 characters in length
- ✓ At least one uppercase letter (A-Z)
- ✓ At least one lowercase letter (a-z)
- ✓ At least one number (0-9)
- ✓ At least one special character (@#$%^&*!)
- ✓ Unique for every account

**Example Generated Password:** `aB3$xK9@mL2`

## Setup Instructions

### 1. Install Dependencies

Backend dependencies:
```bash
cd backend
npm install bcrypt
```

### 2. Database Migration

The database automatically adds required columns on server startup:
- `username` - Student login username
- `password_hash` - Bcrypt hashed password
- `first_login_required` - Flag for first login password change

### 3. Environment Variables

Ensure `VITE_BACKEND_URL` is set in frontend environment (defaults to `http://localhost:4000`):

```env
# .env or .env.local
VITE_BACKEND_URL=http://localhost:4000
```

### 4. Start Server

```bash
# Backend
cd backend
npm start

# Frontend (in separate terminal)
npm run dev
```

## Workflow: Creating a Student Account

### Step 1: Navigate to User Management

1. Admin logs into dashboard
2. Click "User Management" in sidebar
3. Click "Create Student Account" button (green)

### Step 2: Fill Student Information

Form fields:
- First Name (required)
- Last Name (required)
- Middle Name (optional)
- Email Address (required)
- Program (required, dropdown)
- Year Level (required, dropdown)

### Step 3: System Generates Credentials

On form submission, the system:
1. Validates all required fields
2. Checks email doesn't already exist
3. Generates sequential Student ID
4. Creates unique username from name
5. Generates secure temporary password
6. Hashes password with bcrypt
7. Saves account to database with `first_login_required = 1`

### Step 4: Display Credentials

A modal dialog shows:
- Student information (name, email, program, year)
- Generated credentials (Student ID, Username, Temporary Password)
- Copy buttons for each credential
- "Copy All" to copy formatted text
- "Print" to generate printable document
- "Send Email" to email credentials to student

### Step 5: Student First Login

1. Student uses username and temporary password
2. System detects `first_login_required = 1`
3. FirstLoginPasswordChange modal appears
4. Student must change password
5. New password validated against requirements
6. Password updated and flag cleared
7. Student proceeds to dashboard

## Database Schema

### Key Tables

#### Students Table
```sql
CREATE TABLE students (
  id TEXT PRIMARY KEY,
  studentId TEXT UNIQUE NOT NULL,       -- 2026-00001
  firstName TEXT NOT NULL,
  lastName TEXT NOT NULL,
  middleName TEXT,
  email TEXT UNIQUE NOT NULL,
  username TEXT UNIQUE,                 -- juan.delacruz
  password TEXT NOT NULL,               -- Temporary (for backward compat)
  password_hash TEXT,                   -- Bcrypt hash
  program_code TEXT,
  year_level TEXT,
  first_login_required INTEGER DEFAULT 0,
  -- ... other fields ...
  status TEXT NOT NULL,
  submittedAt TEXT NOT NULL,
  FOREIGN KEY (program_code) REFERENCES programs(code)
);
```

## Security Considerations

### Password Storage
- Passwords are hashed with bcrypt (10 salt rounds)
- Original passwords never stored
- Hash comparison using bcrypt.compare()

### First Login Enforcement
- Flag prevents dashboard access until password changed
- Client-side modal cannot be dismissed
- Server validates password change before clearing flag

### Credential Generation
- Temporary passwords are unique and random
- Each account gets new password
- Special characters include safe options (@#$%^&*!)

### User Validation
- Email uniqueness checked before account creation
- Username uniqueness enforced
- Database constraints prevent duplicates

## Testing Checklist

### Account Creation
- [ ] Administrator can navigate to "Create Student Account"
- [ ] Form validates required fields
- [ ] Email uniqueness is enforced
- [ ] Account created with auto-generated Student ID
- [ ] Username generated from name correctly
- [ ] Temporary password meets all requirements
- [ ] Password is hashed in database
- [ ] Account appears in user list
- [ ] Credentials dialog displays correctly
- [ ] Copy buttons work
- [ ] Print functionality opens print dialog
- [ ] Send Email opens email client

### First Login Password Change
- [ ] First login shows password change modal
- [ ] Modal cannot be dismissed
- [ ] Password strength indicator works
- [ ] Requirements checkmarks appear/disappear
- [ ] Passwords must match before submit enabled
- [ ] Invalid password shows error messages
- [ ] Valid password completes change
- [ ] First login flag cleared after change
- [ ] Student proceeds to dashboard
- [ ] Second login doesn't require password change

### Login Validation
- [ ] Can login with correct username and password
- [ ] Cannot login with wrong password
- [ ] Can login with email instead of username
- [ ] Detects first login requirement
- [ ] System detects changed password

## Troubleshooting

### Issue: "Password hashing failed"
- Ensure bcrypt is installed in backend: `npm install bcrypt`
- Restart backend server

### Issue: "Email already exists"
- Email validation is case-insensitive and trimmed
- Verify email isn't already in database

### Issue: Credentials dialog not showing
- Check console for API errors
- Verify backend is running and accessible
- Check `VITE_BACKEND_URL` environment variable

### Issue: First login password change stuck
- Clear browser localStorage/sessionStorage
- Hard refresh page (Ctrl+F5)
- Check browser console for errors

## Files Modified/Created

### New Files Created
- `src/lib/password-utils.ts` - Client password utilities
- `backend/password-utils.js` - Server password hashing
- `src/components/StudentCredentialsDialog.tsx` - Credentials display
- `src/components/FirstLoginPasswordChange.tsx` - Password change flow

### Files Modified
- `backend/package.json` - Added bcrypt dependency
- `backend/db.js` - Added database migrations for new columns
- `backend/index.js` - Added 3 new API endpoints
- `src/routes/dashboard/admin.users.tsx` - Enhanced with student account creation

## Integration with Existing System

### Authentication Flow
The module integrates with existing auth context:
- Admin role check for account creation
- Student role for first login handling
- Existing role-based access control maintained

### Database Integration
- Uses existing database connection
- Compatible with SQLite
- Migrations run automatically on startup
- No schema conflicts with existing tables

### UI/UX Integration
- Matches existing component styling
- Uses existing UI component library
- Consistent with dashboard design
- Toast notifications for user feedback

## Next Steps

1. **Deploy Backend:** Install bcrypt and restart server
2. **Test Account Creation:** Create test student accounts
3. **Test First Login:** Login with generated credentials
4. **Monitor Logs:** Check console for any errors
5. **User Training:** Educate admins on account creation workflow

## Support

For issues or questions:
1. Check troubleshooting section
2. Review console error messages
3. Verify database migrations ran
4. Confirm bcrypt installation
5. Check environment variables
