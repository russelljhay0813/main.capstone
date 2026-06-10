# Quick Start: Student Account Creation Module

## 🚀 Quick Setup (5 minutes)

### Step 1: Install Backend Dependency
```bash
cd backend
npm install bcrypt
```

### Step 2: Start Services
```bash
# Terminal 1: Backend
cd backend
npm start

# Terminal 2: Frontend
npm run dev
```

### Step 3: Access Admin Dashboard
1. Login as admin user
2. Navigate to "User Management"
3. Click "Create Student Account" button (green)

---

## 📋 Creating Your First Student Account

### Form Fields
| Field | Description | Example |
|-------|-------------|---------|
| First Name | Required | Juan |
| Last Name | Required | Dela Cruz |
| Middle Name | Optional | Santos |
| Email | Required, unique | juan@bwest.edu.ph |
| Program | Required | BS Accounting Information System |
| Year Level | Required | 1 |

### What Gets Generated Automatically
| Item | Format | Example |
|------|--------|---------|
| Student ID | YYYY-NNNNN | 2026-00001 |
| Username | firstname.lastname | juan.delacruz |
| Temp Password | 10-12 chars | aB3$xK9@mL2 |

### Credential Actions
After account creation, you can:
- **📋 Copy** - Copy individual credentials
- **📋 Copy All** - Copy all credentials as formatted text
- **🖨️ Print** - Print credentials with school letterhead
- **📧 Email** - Email credentials to student

---

## 🔐 Password Security

### Generated Passwords Include:
- ✓ Uppercase letters (A-Z)
- ✓ Lowercase letters (a-z)
- ✓ Numbers (0-9)
- ✓ Special characters (@#$%^&*!)
- ✓ 10-12 characters length
- ✓ Unique per account
- ✓ Bcrypt hashed (never stored plain text)

### First Login Flow:
1. Student logs in with username + temp password
2. System detects first login
3. Password change modal appears (cannot dismiss)
4. Student enters new password meeting requirements
5. Password strength indicator shows real-time feedback
6. Student confirms password and proceeds to dashboard
7. All future logins use new password

---

## ✅ Verification Checklist

### ✓ Account Creation Works
- [ ] Can fill student form without errors
- [ ] Can submit form
- [ ] Credentials dialog appears
- [ ] Credentials match expected format
- [ ] Copy buttons work
- [ ] Print opens print dialog
- [ ] Email opens email client

### ✓ Database Storage
- [ ] Student ID is unique
- [ ] Username is unique
- [ ] Email is unique
- [ ] New student appears in user list
- [ ] Account status is "Active"

### ✓ First Login Works
- [ ] Can login with username and temp password
- [ ] Cannot login with wrong password
- [ ] Password change modal appears
- [ ] Cannot close modal without changing password
- [ ] Password strength checker works
- [ ] Cannot submit with weak password
- [ ] Can submit with strong password
- [ ] Second login doesn't require password change

---

## 🐛 Troubleshooting

### Error: "Cannot find module bcrypt"
**Solution:** Install bcrypt
```bash
cd backend
npm install bcrypt
npm start
```

### Error: "Email already exists"
**Solution:** Use a unique email address for each student

### Credentials dialog not showing
**Solution:** 
1. Check browser console for errors
2. Verify backend is running: `http://localhost:4000`
3. Check `VITE_BACKEND_URL` environment variable

### Cannot change password on first login
**Solution:**
1. Check password meets all requirements (uppercase, lowercase, number, special char)
2. Verify passwords match
3. Try hard refresh (Ctrl+F5)

---

## 📱 User Interface

### Admin Dashboard
- **User Management** page shows all users in table
- **Create Student Account** button (green) - For new students
- **Create User** button (blue) - For faculty/staff
- Filters by role and search functionality

### Student Account Creation Dialog
- Form with required fields highlighted
- Program and Year Level dropdowns
- Submit button disabled until form complete
- Shows loading state during submission

### Credentials Dialog
- Student information display
- Highlighted credentials section
- Copy buttons for each field
- Print, Email, and Done buttons
- Important notice about first login

### First Login Password Change
- Modal that cannot be dismissed
- Current password field
- New password field with strength meter
- Confirm password field
- Real-time validation of requirements
- Shows/hide password toggles

---

## 📚 Files Overview

| File | Purpose |
|------|---------|
| `src/lib/password-utils.ts` | Password generation utilities |
| `backend/password-utils.js` | Bcrypt password hashing |
| `backend/index.js` | API endpoints for account creation |
| `backend/db.js` | Database migrations |
| `src/components/StudentCredentialsDialog.tsx` | Credentials display modal |
| `src/components/FirstLoginPasswordChange.tsx` | First login password change |
| `src/routes/dashboard/admin.users.tsx` | Admin user management |

---

## 🔗 API Reference

### Create Account
```
POST /api/students/account-creation
Content-Type: application/json

{
  "firstName": "Juan",
  "lastName": "Dela Cruz",
  "middleName": "Santos",
  "email": "juan@bwest.edu.ph",
  "program_code": "BSAIS",
  "year_level": "1"
}

Response: { studentId, username, tempPassword, ... }
```

### Change Password
```
POST /api/students/change-password
Content-Type: application/json

{
  "studentId": "2026-00001",
  "currentPassword": "aB3$xK9@mL2",
  "newPassword": "NewP@ssw0rd123"
}

Response: { success: true, message: "..." }
```

### Validate Login
```
POST /api/students/validate-login
Content-Type: application/json

{
  "usernameOrEmail": "juan.delacruz",
  "password": "aB3$xK9@mL2"
}

Response: { 
  success: true, 
  studentId: "2026-00001",
  requiresPasswordChange: true 
}
```

---

## 📞 Need Help?

1. **Check the full guide:** `STUDENT_ACCOUNT_CREATION_GUIDE.md`
2. **Review console errors:** Open browser DevTools (F12)
3. **Check backend logs:** Look at terminal where backend is running
4. **Verify database:** Check `backend/bwest.db` exists and is accessible

---

## 🎯 Next Steps

1. ✅ Install bcrypt
2. ✅ Start backend and frontend
3. ✅ Create a test student account
4. ✅ Test first login flow
5. ✅ Train admins on usage
6. ✅ Monitor for any issues

---

**Last Updated:** June 9, 2026
**Status:** Ready for Production ✓
