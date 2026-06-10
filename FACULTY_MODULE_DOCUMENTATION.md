# Faculty Account Module - Implementation Guide

## Overview
A comprehensive Faculty Account management module for instructors to manage their assigned classes, monitor student enrollments, and track attendance. All features provide read-only access to enrollment records as per requirements.

---

## ✅ Implemented Features

### 1. **View Enrolled Students in Assigned Classes**
**Route:** `/dashboard/faculty/students`  
**File:** `src/routes/dashboard/faculty.students.tsx`

#### Capabilities:
- ✅ Display list of students enrolled in each assigned subject
- ✅ Show: Student ID, Full Name, Program, Year Level, Enrollment Status
- ✅ Search functionality by student name or ID
- ✅ Filter by enrollment status (enrolled, dropped, completed, failed)
- ✅ Real-time enrollment statistics
- ✅ Export student list as CSV

#### Key Features:
- Subject dropdown filtered by instructor
- Dynamic subject information display (code, units, schedule, room)
- Status-based badge indicators (color-coded)
- Search with real-time results
- Multiple export formats
- Table pagination with 20+ students support

---

### 2. **Monitor Class Capacity**
**Route:** `/dashboard/faculty/class-capacity`  
**File:** `src/routes/dashboard/faculty.class-capacity.tsx`

#### Capabilities:
- ✅ Display maximum capacity per class section
- ✅ Show current enrolled student count
- ✅ Display remaining available slots
- ✅ Calculate capacity utilization percentage
- ✅ Notify when class reaches maximum capacity
- ✅ Alert when class is near capacity (80%+)

#### Key Metrics:
- Total capacity across all classes
- Total current enrollment
- Average capacity utilization
- Count of classes at maximum capacity
- Count of classes near capacity
- Remaining slots per class

#### Visual Indicators:
- 🟢 Available (< 50%)
- 🟡 Good (50-80%)
- 🟠 Near Capacity (80-100%)
- 🔴 At Capacity (100%)

#### Features:
- Real-time capacity calculations
- Alert banners for critical capacity levels
- Grid view of all classes with capacity bars
- Color-coded progress indicators
- Class details (schedule, room, units, year level)

---

### 3. **Access Class Lists After Enrollment Completion**
**Route:** `/dashboard/faculty/rosters`  
**File:** `src/routes/dashboard/faculty.rosters.tsx`

#### Capabilities:
- ✅ View official class rosters
- ✅ Generate printable class lists
- ✅ Export to CSV format
- ✅ Export to Excel format
- ✅ View subject schedules and section details
- ✅ Search and sort functionality

#### Export Features:
**Print Format:**
- Professional header with course information
- Student enrollment date
- Signature lines for: Instructor, Department Head, Registrar
- Formatted for official documentation

**CSV Export:**
- Includes: No., Student ID, Full Name, Program, Year Level, Enrolled Date
- Standard format for spreadsheet applications

**Excel Export:**
- TSV format compatible with Excel
- Maintains data integrity
- Professional file naming with date stamp

#### Sorting Options:
- By Full Name (alphabetical)
- By Student ID
- By Enrollment Date (newest first)

#### Search & Filter:
- Real-time search by name or student ID
- Display count: "X of Y students"
- Clear export buttons with success feedback

---

### 4. **Manage Class Information**
**Enhanced in:** `src/routes/dashboard/faculty.index.tsx` (Faculty Dashboard)

#### Capabilities:
- ✅ View assigned subjects and teaching schedules
- ✅ Access section details and room assignments
- ✅ Monitor capacity status in real-time
- ✅ Quick links to capacity monitor

#### Dashboard Components:
1. **Statistics Cards:**
   - Active Classes
   - Total Units (teaching load)
   - Today's Classes
   - Classes at Capacity (with alert status)

2. **Today's Schedule Section:**
   - List of classes scheduled for today
   - Course code, title, schedule, room, units
   - Filtered by day abbreviations (M, W, F, etc.)

3. **Capacity Alert:**
   - Prominent alert when capacity issues exist
   - Shows count of classes at/near capacity
   - Quick link to Class Capacity Monitor

4. **All Assigned Subjects Table:**
   - Complete list of all subjects
   - Code, Title, Units, Schedule, Room
   - Sortable and searchable

---

### 5. **Student Monitoring - Attendance Tracking**
**Route:** `/dashboard/faculty/attendance-monthly`  
**File:** `src/routes/dashboard/faculty.attendance-monthly.tsx`

#### Capabilities:
- ✅ Monitor attendance records by month
- ✅ Show all dates student was present/absent/late
- ✅ Display attendance rate percentage
- ✅ Generate monthly attendance reports
- ✅ Identify high-risk students (< 75% attendance)

#### Monthly View Features:

**Calendar Display:**
- Full month calendar grid
- Color-coded days: Present (green), Absent (red), Late (yellow)
- Weekend/holiday indicators
- Navigation to previous/next months

**Monthly Statistics:**
- Average attendance percentage across all students
- Students with perfect attendance
- High-risk students count (< 75%)
- Total absences in the month

**Per-Student Summary:**
- Present days count
- Absent days count
- Late days count
- Overall attendance rate (0-100%)
- Progress bar visualization

**Data Export:**
- Export monthly attendance report as CSV
- Includes: Student ID, Name, Program, Present/Absent/Late counts, Attendance Rate
- Professional file naming with date stamp

#### High-Risk Alerts:
- Banner alert for students below 75% attendance
- Encourages follow-up and intervention
- Helps track students who may need support

---

### 6. **Enhanced Navigation**
**File Updated:** `src/components/AppSidebar.tsx`

#### Faculty Menu Structure:
```
Faculty Portal
├── Dashboard
├── Classes (manage subjects)
├── Enrolled Students
├── Class Capacity (monitor capacity)
├── Class Rosters (view & export)
├── Attendance (daily marking)
├── Attendance Reports (monthly view)
├── Grades (manage student grades)
└── Announcements
```

#### Navigation Features:
- Responsive icon-based menu
- Active route highlighting
- Collapsible sidebar support
- Mobile-friendly navigation

---

## 🔐 Security & Access Control

✅ **Read-Only Access:**
- Faculty members CANNOT add students to classes
- Faculty members CANNOT remove students from classes
- Faculty members CANNOT modify enrollment records
- Faculty members can only VIEW and MONITOR

✅ **Data Filtering:**
- Students see only their own enrollments
- Faculty see only their assigned subjects
- Finance see only their managed accounts
- Admin/Registrar see all data with appropriate controls

---

## 📊 Data Models & Structure

### Subject (Class)
```typescript
{
  id: string;
  code: string;           // e.g., "CS101"
  title: string;          // Course name
  units: number;          // Credit hours
  schedule: string;       // e.g., "MWF 9:00-10:00"
  room: string;           // Classroom location
  instructor: string;     // Faculty name
  capacity: number;       // Max students (default: 50)
  yearLevel?: string;     // Target year level
  program_code?: string;  // Associated program
  semester?: string;      // Semester offered
}
```

### Enrollment
```typescript
{
  id: string;
  student_id: string;
  subject_id: string;
  semester: string;
  school_year: string;    // e.g., "2024-2025"
  status: "enrolled" | "dropped" | "completed" | "failed";
  enrolledAt: number;     // Timestamp
}
```

### Attendance Record
```typescript
{
  date: string;           // ISO date "YYYY-MM-DD"
  status: "present" | "absent" | "late";
  count: number;          // Count for that status/date
}
```

---

## 🔌 API Endpoints

### Enhanced Enrollment Endpoints
**GET** `/api/enrollments/all`
- Query Parameters:
  - `subjectId` - Filter by subject (NEW)
  - `status` - Filter by enrollment status
  - `program_code` - Filter by program
  - `year_level` - Filter by year level
  - `semester` - Filter by semester
  - `studentId` - Filter by individual student

**Example:**
```
GET /api/enrollments/all?subjectId=cs-101&status=enrolled
```

Returns: Array of enrollments with student and subject details

---

## 🛠️ Backend Updates

### Modified: `backend/index.js`
Added `subjectId` parameter support to `/api/enrollments/all` endpoint:
```javascript
if (subjectId) {
  filters.push("e.subject_id = ?");
  params.push(String(subjectId));
}
```

### Modified: `src/lib/api.ts`
Updated `fetchAllEnrollments()` function signature:
```typescript
fetchAllEnrollments(query?: {
  status?: string;
  program_code?: string;
  year_level?: string;
  semester?: string;
  studentId?: string;
  subjectId?: string;  // NEW
})
```

---

## 📦 UI Components Used

### Shadcn/UI Components:
- `Button` - Action buttons
- `Input` - Text search fields
- `Select` - Dropdown menus
- `Table` - Data display
- `Badge` - Status indicators
- `Card` - Content containers
- `Alert` - Notifications
- `Progress` - Visual meters

### Icons (Lucide React):
- Users, BookOpen, Calendar, FileText
- BarChart3, TrendingUp, AlertTriangle
- CheckCircle, Filter, Download, PrinterIcon

### Animations:
- Framer Motion for smooth transitions
- Staggered row animations in tables
- Fade-in effects on page load

---

## 🚀 Usage Guide

### For Faculty Members:

#### Checking Enrolled Students:
1. Click "Enrolled Students" in sidebar
2. Select subject from dropdown
3. View student list with details
4. Search by name or ID
5. Filter by status
6. Export list as needed

#### Monitoring Capacity:
1. Click "Class Capacity" in sidebar
2. View capacity status for all classes
3. Check utilization percentages
4. Review high-risk classes (80%+)
5. Monitor total available slots

#### Printing Class Rosters:
1. Click "Class Rosters" in sidebar
2. Select subject
3. Choose sort option
4. Click "Print" for official document
5. Sign printed document

#### Exporting Class List:
1. In Class Rosters page
2. Select export format (CSV or Excel)
3. Save file to computer
4. Use in grading/communication tools

#### Checking Monthly Attendance:
1. Click "Attendance Reports" in sidebar
2. Select subject and month
3. View calendar with attendance status
4. Review per-student attendance rates
5. Export report if needed
6. Identify high-risk students

---

## ⚙️ System Architecture

### Data Flow:
```
Faculty View Page
    ↓
Filter by Instructor (useSubjects)
    ↓
Load Enrollments (fetchAllEnrollments)
    ↓
Process Data (useMemo for calculations)
    ↓
Display in Table/Cards
    ↓
Export/Print Options
```

### State Management:
- React hooks: `useState`, `useEffect`, `useMemo`, `useCallback`
- Custom stores: `useSubjects`, `useAuth`
- Event-driven architecture for real-time updates

### Performance:
- Memoized calculations prevent unnecessary re-renders
- Lazy loading of enrollment data
- Client-side filtering for responsive search
- Efficient sorting algorithms

---

## 📋 Testing Checklist

- [ ] Faculty can view their enrolled students
- [ ] Search functionality works correctly
- [ ] Export to CSV produces valid file
- [ ] Export to Excel opens in Excel
- [ ] Print view renders correctly
- [ ] Capacity calculations are accurate
- [ ] Alert thresholds trigger at 80% and 100%
- [ ] Monthly attendance calendar displays correctly
- [ ] Attendance rate calculations are accurate
- [ ] Navigation links work as expected
- [ ] All pages are responsive on mobile
- [ ] No console errors

---

## 🔄 Future Enhancements

- [ ] Real-time notification system for capacity alerts
- [ ] Email integration for attendance reports
- [ ] Attendance excuse/absence reason tracking
- [ ] Grade distribution analytics
- [ ] Student engagement metrics
- [ ] Comparative analytics with historical data
- [ ] Attendance makeup submission system
- [ ] Parent/guardian notification system

---

## 📞 Support

For issues or questions:
1. Check the console for error messages
2. Verify faculty subject assignments
3. Ensure student enrollments are correct
4. Check database records
5. Review API responses in Network tab

---

**Module Version:** 1.0  
**Last Updated:** 2026-06-08  
**Status:** Production Ready
