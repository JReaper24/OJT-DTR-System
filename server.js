// OJT DTR System - Server with JSON File Database
const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');

const app = express();
app.use(express.static(__dirname));
const PORT = process.env.PORT || 3000;
const DB_FILE = path.join(__dirname, 'dtr_database.json');

// ============================================================
// ACCOUNT PASSWORDS - All student account passwords
// ============================================================
/*
 * ====================================================================
 *                       ALL ACCOUNT PASSWORDS
 * ====================================================================
 * 
 * Format: 'student_id' => { 'username': 'username', 'password': 'password' }
 * 
 * CURRENT ACCOUNTS:
 * -----------------
 * Student ID 1 (Juneco Dave A. Marollano)     - Username: juneco, Password: juneco123
 * Student ID 4 (Raven Ebale)                   - Username: raven, Password: raven456
 * Student ID 5 (Rhey Jay S. Cocamas)          - Username: rhey, Password: rhey789
 * 
 * ====================================================================
 * TO ADD A NEW ACCOUNT:
 * Simply add a new line below in this format:
 * 'student_id': { 'username': 'username', 'password': 'password' },
 * ====================================================================
 */

const ACCOUNT_CREDENTIALS = {
    '1': { username: 'juneco', password: 'juneco123' },    // Juneco Dave A. Marollano
    '4': { username: 'raven', password: 'raven456' },     // Raven Ebale
    '5': { username: 'rhey', password: 'rhey789' },      // Rhey Jay S. Cocamas
    // Add future accounts below:
    // '6': { username: 'newuser', password: 'newpassword' },
};

/**
 * Verify student login credentials
 * @param {string} username
 * @param {string} password
 * @returns {object|null}
 */
function verifyStudentLogin(username, password) {
    for (const [studentId, creds] of Object.entries(ACCOUNT_CREDENTIALS)) {
        if (creds.username === username && creds.password === password) {
            return { studentId: parseInt(studentId), ...creds };
        }
    }
    return null;
}

/**
 * Get credentials for a specific student ID
 * @param {number} studentId
 * @returns {object|null}
 */
function getStudentCredentials(studentId) {
    return ACCOUNT_CREDENTIALS[studentId] || null;
}

/**
 * Add credentials for a new student
 * @param {number} studentId
 * @param {string} username
 * @param {string} password
 * @returns {object} Result with success status and error message
 */
function addStudentCredentials(studentId, username, password) {
    // Check for duplicate username
    for (const [id, creds] of Object.entries(ACCOUNT_CREDENTIALS)) {
        if (creds.username === username) {
            return { success: false, error: 'Username already exists' };
        }
    }
    
    ACCOUNT_CREDENTIALS[studentId] = { username, password };
    return { success: true };
}

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname)));

// Initialize Database
function initDB() {
    if (!fs.existsSync(DB_FILE)) {
        const initialData = {
            students: [],
            timeRecords: [],
            settings: {
                studentCounter: 0,
                recordCounter: 0
            }
        };
        fs.writeFileSync(DB_FILE, JSON.stringify(initialData, null, 2));
    }
}

function readDB() {
    initDB();
    const data = fs.readFileSync(DB_FILE, 'utf8');
    return JSON.parse(data);
}

function writeDB(data) {
    fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
}

// ==================== STUDENT API ROUTES ====================

// Get all students (both active and inactive)
app.get('/api/students', (req, res) => {
    try {
        const db = readDB();
        // Return all students with their active status
        const students = db.students.map(s => ({
            id: s.id,
            name: s.name,
            required_hours: s.required_hours,
            company: s.company,
            created_at: s.created_at,
            is_active: s.is_active
        }));
        res.json(students);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get all students (including inactive) for switching
app.get('/api/students/all', (req, res) => {
    try {
        const db = readDB();
        res.json(db.students);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get all accounts with passwords (for admin)
app.get('/api/accounts', (req, res) => {
    try {
        const accounts = getAllAccounts();
        res.json(accounts);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// ============================================================
// SESSION MANAGEMENT (Simple in-memory)
// ============================================================
let currentSession = null;

// Login endpoint
app.post('/api/login', (req, res) => {
    try {
        const { username, password } = req.body;
        
        if (!username || !password) {
            return res.status(400).json({ error: 'Username and password are required' });
        }
        
        // Verify credentials
        const user = verifyStudentLogin(username, password);
        if (!user) {
            return res.status(401).json({ error: 'Invalid username or password' });
        }
        
        const db = readDB();
        const student = db.students.find(s => s.id === user.studentId);
        
        if (!student) {
            return res.status(404).json({ error: 'Student not found' });
        }
        
        // Set session
        currentSession = { studentId: student.id, username: user.username };
        
        // Deactivate all students first
        db.students.forEach(s => { s.is_active = false; });
        
        // Activate this student
        student.is_active = true;
        writeDB(db);
        
        res.json({ 
            message: `Welcome ${student.name}!`, 
            student: student,
            username: user.username
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Logout endpoint
app.post('/api/logout', (req, res) => {
    try {
        const db = readDB();
        
        // Deactivate all students
        db.students.forEach(s => { s.is_active = false; });
        writeDB(db);
        
        // Clear session
        currentSession = null;
        
        res.json({ message: 'Successfully logged out', redirect: 'login.html' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get current session
app.get('/api/session', (req, res) => {
    if (currentSession) {
        const db = readDB();
        const student = db.students.find(s => s.id === currentSession.studentId);
        res.json({ loggedIn: true, student: student, username: currentSession.username });
    } else {
        res.json({ loggedIn: false });
    }
});

// Switch to a specific student (sign in as different student)
app.post('/api/students/switch/:id', (req, res) => {
    try {
        const { id } = req.params;
        const { password } = req.body;
        
        // Verify password first
        const creds = getStudentCredentials(parseInt(id));
        if (!creds || creds.password !== password) {
            return res.status(401).json({ error: 'Invalid password' });
        }
        
        const db = readDB();
        
        // Deactivate all students
        db.students.forEach(s => {
            s.is_active = false;
        });
        
        // Activate the selected student
        const student = db.students.find(s => s.id == id);
        if (!student) {
            return res.status(404).json({ error: 'Student not found' });
        }
        
        student.is_active = true;
        writeDB(db);
        
        res.json({ message: `Now signed in as ${student.name}`, student });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Delete a student account
app.delete('/api/students/:id', (req, res) => {
    try {
        const { id } = req.params;
        const db = readDB();
        
        const studentIndex = db.students.findIndex(s => s.id == id);
        
        if (studentIndex === -1) {
            return res.status(404).json({ error: 'Student not found' });
        }
        
        const student = db.students[studentIndex];
        
        // Check if this is the only student
        if (db.students.length === 1) {
            return res.status(400).json({ error: 'Cannot delete the only student account. Create a new one first.' });
        }
        
        // If deleting the active student, activate another student first
        if (student.is_active) {
            // Find another student to activate
            const anotherStudent = db.students.find(s => s.id != id);
            if (anotherStudent) {
                anotherStudent.is_active = true;
            }
        }
        
        // Remove the student
        db.students.splice(studentIndex, 1);
        
        // Also delete all time records for this student
        db.timeRecords = db.timeRecords.filter(r => r.student_id != id);
        
        writeDB(db);
        
        res.json({ message: `Student ${student.name} and their records have been deleted` });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get current active student
app.get('/api/students/active', (req, res) => {
    try {
        const db = readDB();
        const student = db.students.find(s => s.is_active === true);
        res.json(student || null);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Create new student or switch to existing
app.post('/api/students', (req, res) => {
    try {
        const { name, requiredHours, company, username, password } = req.body;
        const db = readDB();
        
        // Deactivate all existing students
        db.students.forEach(s => {
            s.is_active = false;
        });
        
        // Create new student as active
        db.settings.studentCounter++;
        const newStudent = {
            id: db.settings.studentCounter,
            name: name,
            required_hours: requiredHours,
            company: company,
            created_at: new Date().toISOString(),
            is_active: true
        };
        
        db.students.push(newStudent);
        
        // Add credentials for new student if provided
        if (username && password) {
            const credResult = addStudentCredentials(newStudent.id, username, password);
            if (!credResult.success) {
                // Remove the student if credentials failed
                db.students.pop();
                return res.status(400).json({ error: credResult.error });
            }
        }
        
        writeDB(db);
        
        res.status(201).json(newStudent);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Update student info (but preserve the record)
app.put('/api/students/:id', (req, res) => {
    try {
        const { id } = req.params;
        const { name, company } = req.body;
        const db = readDB();
        
        const studentIndex = db.students.findIndex(s => s.id == id);
        
        if (studentIndex === -1) {
            return res.status(404).json({ error: 'Student not found' });
        }
        
        // Can only update name and company, NOT required_hours (to maintain integrity)
        db.students[studentIndex].name = name;
        db.students[studentIndex].company = company;
        
        writeDB(db);
        res.json(db.students[studentIndex]);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Update student credentials (username/password)
app.put('/api/students/:id/credentials', (req, res) => {
    try {
        const { id } = req.params;
        const { currentPassword, newUsername, newPassword } = req.body;
        const db = readDB();
        
        // Verify current password
        const creds = getStudentCredentials(parseInt(id));
        if (!creds || creds.password !== currentPassword) {
            return res.status(400).json({ error: 'Current password is incorrect' });
        }
        
        // Check if new username is already taken (if provided)
        if (newUsername) {
            for (const [studentId, existingCreds] of Object.entries(ACCOUNT_CREDENTIALS)) {
                if (parseInt(studentId) !== parseInt(id) && existingCreds.username === newUsername) {
                    return res.status(400).json({ error: 'Username already exists' });
                }
            }
        }
        
        // Update credentials
        const newCreds = {
            username: newUsername || creds.username,
            password: newPassword || creds.password
        };
        ACCOUNT_CREDENTIALS[id] = newCreds;
        
        res.json({ message: 'Credentials updated successfully' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Reset student (No admin code required - direct reset)
app.post('/api/students/reset', (req, res) => {
    try {
        const db = readDB();
        
        // Deactivate current student
        db.students.forEach(s => {
            if (s.is_active) s.is_active = false;
        });
        
        writeDB(db);
        
        res.json({ message: 'Student record deactivated. A new student can now be registered.' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Delete all time records for active student
app.delete('/api/records/all', (req, res) => {
    try {
        const db = readDB();
        
        // Find the currently active student
        const student = db.students.find(s => s.is_active === true);
        
        if (!student) {
            return res.status(404).json({ error: 'No active student found' });
        }
        
        // Filter out records for this student
        db.timeRecords = db.timeRecords.filter(r => r.student_id !== student.id);
        
        writeDB(db);
        
        res.json({ message: 'All time records deleted successfully' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// ==================== TIME RECORDS API ROUTES ====================

// Get all time records for active student ONLY
app.get('/api/records', (req, res) => {
    try {
        const db = readDB();
        
        // Find the currently active student
        const student = db.students.find(s => s.is_active === true);
        
        if (!student) {
            // No student is signed in
            return res.json([]);
        }
        
        // Filter records to ONLY show the active student's records
        const records = db.timeRecords
            .filter(r => r.student_id === student.id)
            .sort((a, b) => new Date(b.date) - new Date(a.date));
        
        res.json(records);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get student with records and summary - ONLY active student's data
app.get('/api/student/summary', (req, res) => {
    try {
        const db = readDB();
        
        // Find ONLY the active student (strict equality check)
        const student = db.students.find(s => s.is_active === true);
        
        if (!student) {
            return res.json({ student: null, records: [], summary: { gainedHours: 0, remainingHours: 0 } });
        }
        
        // Filter to ONLY show this student's records
        const records = db.timeRecords
            .filter(r => r.student_id === student.id)
            .sort((a, b) => new Date(b.date) - new Date(a.date));
        
        // Calculate totals with x2 multiplier
        const gainedHours = records.reduce((sum, record) => {
            const hours = record.is_x2 ? record.net_hours * 2 : record.net_hours;
            return sum + hours;
        }, 0);
        const remainingHours = Math.max(0, student.required_hours - gainedHours);
        
        res.json({
            student,
            records,
            summary: {
                gainedHours,
                remainingHours,
                requiredHours: student.required_hours,
                progressPercent: Math.min(100, (gainedHours / student.required_hours) * 100)
            }
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Add time record - only for currently signed in student
app.post('/api/records', (req, res) => {
    try {
        const { date, timeIn, timeOut, totalHours, netHours, isX2, isOT } = req.body;
        const db = readDB();
        
        // Find the active student
        const student = db.students.find(s => s.is_active === true);
        
        if (!student) {
            return res.status(400).json({ error: 'No active student found. Please set up student first.' });
        }
        
        // Check if record for this date already exists
        const existingRecord = db.timeRecords.find(r => r.student_id === student.id && r.date === date);
        
        if (existingRecord) {
            return res.status(400).json({ error: 'A time record for this date already exists. Edit the existing record instead.' });
        }
        
        db.settings.recordCounter++;
        const newRecord = {
            id: db.settings.recordCounter,
            student_id: student.id,
            date: date,
            time_in: timeIn,
            time_out: timeOut,
            total_hours: totalHours,
            net_hours: netHours,
            is_x2: isX2 || false,
            is_ot: isOT || false,
            created_at: new Date().toISOString()
        };
        
        db.timeRecords.push(newRecord);
        writeDB(db);
        
        res.status(201).json(newRecord);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Update time record - only for active student's records
app.put('/api/records/:id', (req, res) => {
    try {
        const { id } = req.params;
        const { date, timeIn, timeOut, totalHours, netHours, isX2, isOT } = req.body;
        const db = readDB();
        
        // Find the active student
        const student = db.students.find(s => s.is_active === true);
        
        if (!student) {
            return res.status(400).json({ error: 'No active student found' });
        }
        
        // Find the record - must belong to active student
        const recordIndex = db.timeRecords.findIndex(r => r.id == id && r.student_id === student.id);
        
        if (recordIndex === -1) {
            return res.status(404).json({ error: 'Record not found' });
        }
        
        db.timeRecords[recordIndex].date = date;
        db.timeRecords[recordIndex].time_in = timeIn;
        db.timeRecords[recordIndex].time_out = timeOut;
        db.timeRecords[recordIndex].total_hours = totalHours;
        db.timeRecords[recordIndex].net_hours = netHours;
        db.timeRecords[recordIndex].is_x2 = isX2 || false;
        db.timeRecords[recordIndex].is_ot = isOT || false;
        
        writeDB(db);
        res.json(db.timeRecords[recordIndex]);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Delete time record - only for active student's records
app.delete('/api/records/:id', (req, res) => {
    try {
        const { id } = req.params;
        const db = readDB();
        
        // Find the active student
        const student = db.students.find(s => s.is_active === true);
        
        if (!student) {
            return res.status(400).json({ error: 'No active student found' });
        }
        
        // Find and delete the record - must belong to active student
        const recordIndex = db.timeRecords.findIndex(r => r.id == id && r.student_id === student.id);
        
        if (recordIndex === -1) {
            return res.status(404).json({ error: 'Record not found' });
        }
        
        db.timeRecords.splice(recordIndex, 1);
        writeDB(db);
        
        res.json({ message: 'Record deleted successfully' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Clear all time records (preserves student info) - only for active student
app.delete('/api/records', (req, res) => {
    try {
        const db = readDB();
        const student = db.students.find(s => s.is_active === true);
        
        if (student) {
            db.timeRecords = db.timeRecords.filter(r => r.student_id !== student.id);
        }
        
        writeDB(db);
        
        res.json({ message: 'All time records deleted successfully' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Serve the HTML file
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

// Initialize and start server
initDB();
app.listen(PORT, () => {
    console.log(`OJT DTR Server running on http://localhost:${PORT}`);
    console.log('Database file:', DB_FILE);
});
