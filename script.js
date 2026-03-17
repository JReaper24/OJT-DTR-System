// DTR System JavaScript - Server Version
// OJT Daily Time Record System with SQLite Database

// Constants
const LUNCH_DEDUCTION = 1; // 1 hour for lunch
const API_BASE = '/api';

// Initialize app
document.addEventListener('DOMContentLoaded', async () => {
    await checkAuthStatus();
    await loadRecords();
    setDefaultDate();
    setupAuthEventListeners();
    initCalendar();
});

// ==================== AUTH/SIGN IN/OUT FUNCTIONS ====================

// Check if a student is signed in
async function checkAuthStatus() {
    try {
        // Check session using new session endpoint
        const sessionResponse = await fetch('/api/session');
        const sessionData = await sessionResponse.json();
        
        const signedInInfo = document.getElementById('signedInInfo');
        const noStudent = document.getElementById('noStudent');
        const currentStudentName = document.getElementById('currentStudentName');
        const dtrSection = document.getElementById('dtrSection');
        const studentForm = document.getElementById('studentForm');
        
        if (sessionData.loggedIn && sessionData.student) {
            // Student is signed in
            signedInInfo.style.display = 'flex';
            noStudent.style.display = 'none';
            currentStudentName.textContent = sessionData.student.name;
            dtrSection.style.display = 'block';
            studentForm.style.display = 'none'; // Hide student form, use settings modal instead
            await loadStudentInfo();
            await loadRecords();  // Load records for the current student
            await updateSummary();
        } else {
            // No student signed in - redirect to login
            signedInInfo.style.display = 'none';
            noStudent.style.display = 'block';
            dtrSection.style.display = 'none';
            // Redirect to login page
            window.location.href = 'login.html';
        }
    } catch (error) {
        console.error('Error checking auth status:', error);
    }
}

// Setup auth event listeners
function setupAuthEventListeners() {
    // Sign In button
    document.getElementById('signInBtn').addEventListener('click', () => {
        // Redirect to login page
        window.location.href = 'login.html';
    });
    
    // Sign Out button
    document.getElementById('signOutBtn').addEventListener('click', async () => {
        await signOut();
    });
    
    // Settings button
    document.getElementById('settingsBtn').addEventListener('click', () => {
        document.getElementById('settingsModal').style.display = 'flex';
    });
    
    // Close Settings Modal
    document.getElementById('closeSettingsModal').addEventListener('click', () => {
        document.getElementById('settingsModal').style.display = 'none';
    });
    
    // Edit Profile button (in settings)
    document.getElementById('editProfileBtn').addEventListener('click', async () => {
        // Load current student info into profile modal
        await loadProfileInfo();
        
        // Reset to first tab
        document.querySelectorAll('.profile-tab').forEach(tab => tab.classList.remove('active'));
        document.querySelector('.profile-tab[data-tab="personal"]').classList.add('active');
        document.querySelectorAll('.profile-content').forEach(content => content.classList.remove('active'));
        document.getElementById('personalTab').classList.add('active');
        
        document.getElementById('settingsModal').style.display = 'none';
        document.getElementById('profileModal').style.display = 'flex';
    });
    
    // Close Profile Modal
    document.getElementById('closeProfileModal').addEventListener('click', () => {
        document.getElementById('profileModal').style.display = 'none';
    });
    
    // Profile Tab Switching
    const profileTabs = document.querySelectorAll('.profile-tab');
    profileTabs.forEach(tab => {
        tab.addEventListener('click', () => {
            // Remove active class from all tabs
            profileTabs.forEach(t => t.classList.remove('active'));
            // Add active class to clicked tab
            tab.classList.add('active');
            
            // Hide all content
            document.querySelectorAll('.profile-content').forEach(content => {
                content.classList.remove('active');
            });
            
            // Show selected content
            const tabId = tab.getAttribute('data-tab');
            document.getElementById(tabId + 'Tab').classList.add('active');
        });
    });
    
    // Delete All Records button
    document.getElementById('deleteAllRecordsBtn').addEventListener('click', async () => {
        if (!confirm('Are you sure you want to delete ALL your time records? This action cannot be undone!')) {
            return;
        }
        
        if (!confirm('This will permanently delete all your time records. Continue?')) {
            return;
        }
        
        try {
            await apiCall('/records/all', 'DELETE');
            alert('All time records have been deleted.');
            document.getElementById('settingsModal').style.display = 'none';
            await loadRecords();
            await updateSummary();
        } catch (error) {
            alert('Error deleting records: ' + error.message);
        }
    });
    
    // Profile Info Form submission
    document.getElementById('profileInfoForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const studentId = document.getElementById('studentId').value;
        if (!studentId) {
            alert('No student ID found');
            return;
        }
        
        try {
            await apiCall(`/students/${studentId}`, 'PUT', {
                name: document.getElementById('profileName').value,
                company: document.getElementById('profileCompany').value
            });
            
            alert('Profile updated successfully!');
            document.getElementById('profileModal').style.display = 'none';
            await loadStudentInfo();
            await checkAuthStatus();
        } catch (error) {
            alert('Error updating profile: ' + error.message);
        }
    });
    
    // Profile Credentials Form submission
    document.getElementById('profileCredentialsForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const studentId = document.getElementById('studentId').value;
        if (!studentId) {
            alert('No student ID found');
            return;
        }
        
        const currentPassword = document.getElementById('currentPassword').value;
        const newUsername = document.getElementById('newUsername').value;
        const newPassword = document.getElementById('newPassword').value;
        const confirmPassword = document.getElementById('confirmPassword').value;
        
        if (!currentPassword) {
            alert('Please enter your current password');
            return;
        }
        
        if ((newPassword || newUsername) && newPassword !== confirmPassword) {
            alert('New passwords do not match');
            return;
        }
        
        if (!newUsername && !newPassword) {
            alert('Please enter a new username or password');
            return;
        }
        
        try {
            await apiCall(`/students/${studentId}/credentials`, 'PUT', {
                currentPassword,
                newUsername,
                newPassword
            });
            
            alert('Credentials updated successfully! Please log in again with your new credentials.');
            document.getElementById('profileModal').style.display = 'none';
            await signOut();
        } catch (error) {
            alert('Error updating credentials: ' + error.message);
        }
    });
    
    // Close modal buttons
    document.getElementById('closeSwitchModalBtn').addEventListener('click', () => {
        document.getElementById('studentSwitchModal').style.display = 'none';
    });
    
    // Add New Student button in modal - show the add form view
    document.getElementById('addNewStudentBtn').addEventListener('click', () => {
        document.getElementById('studentListView').style.display = 'none';
        document.getElementById('addStudentView').style.display = 'block';
    });
    
    // Back to List button
    document.getElementById('backToListBtn').addEventListener('click', () => {
        document.getElementById('addStudentView').style.display = 'none';
        document.getElementById('studentListView').style.display = 'block';
    });
    
    // Modal Student Form submission
    document.getElementById('modalStudentForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        
        try {
            const studentInfo = {
                name: document.getElementById('modalStudentName').value,
                requiredHours: parseFloat(document.getElementById('modalRequiredHours').value),
                company: document.getElementById('modalCompanyName').value,
                username: document.getElementById('modalUsername').value,
                password: document.getElementById('modalPassword').value
            };
            
            await apiCall('/students', 'POST', studentInfo);
            
            // Close modal and refresh
            document.getElementById('studentSwitchModal').style.display = 'none';
            
            // Clear the form
            document.getElementById('modalStudentForm').reset();
            
            // Refresh the auth status
            await checkAuthStatus();
            
            alert('New student created and signed in successfully!');
        } catch (error) {
            alert('Error creating student: ' + error.message);
        }
    });
}

// Show student switch modal
async function showStudentSwitchModal() {
    try {
        const students = await apiCall('/students/all');
        const studentList = document.getElementById('studentList');
        const modal = document.getElementById('studentSwitchModal');
        
        // Show student list view, hide add student view
        document.getElementById('studentListView').style.display = 'block';
        document.getElementById('addStudentView').style.display = 'none';
        
        studentList.innerHTML = '';
        
        if (students.length === 0) {
            studentList.innerHTML = '<p class="no-students">No students registered yet. Add a new student!</p>';
        } else {
            students.forEach(student => {
                const studentItem = document.createElement('div');
                studentItem.className = 'student-item' + (student.is_active ? ' active' : '');
                
                // Build the buttons based on student status
                let actionButtons = '';
                if (student.is_active) {
                    actionButtons = '<span class="badge">Currently Signed In</span>';
                } else {
                    actionButtons = `
                        <button class="btn btn-sm btn-primary sign-in-as-btn">Sign In</button>
                        <button class="btn btn-sm btn-danger delete-student-btn">Remove</button>
                    `;
                }
                
                // Only show delete button for non-active students or if there are multiple students
                if (students.length > 1) {
                    actionButtons = student.is_active 
                        ? '<span class="badge">Currently Signed In</span>'
                        : `<button class="btn btn-sm btn-primary sign-in-as-btn">Sign In</button>
                           <button class="btn btn-sm btn-danger delete-student-btn">Remove</button>`;
                }
                
                studentItem.innerHTML = `
                    <div class="student-info">
                        <strong>${student.name}</strong>
                        <small>${student.company || 'No company'}</small>
                        <small>${student.required_hours} hours required</small>
                    </div>
                    <div class="student-actions">${actionButtons}</div>
                `;
                
                // Add sign in button functionality
                if (!student.is_active) {
                    const signInBtn = studentItem.querySelector('.sign-in-as-btn');
                    if (signInBtn) {
                        signInBtn.addEventListener('click', async () => {
                            // Ask for password directly
                            const password = prompt(`Enter password for ${student.name}:`);
                            if (password) {
                                await switchToStudent(student.id, password);
                            }
                        });
                    }
                    
                    // Add delete button functionality
                    const deleteBtn = studentItem.querySelector('.delete-student-btn');
                    if (deleteBtn) {
                        deleteBtn.addEventListener('click', async () => {
                            await deleteStudent(student.id, student.name);
                        });
                    }
                }
                
                studentList.appendChild(studentItem);
            });
        }
        
        modal.style.display = 'flex';
    } catch (error) {
        console.error('Error loading students:', error);
        alert('Error loading students: ' + error.message);
    }
}

// Switch to a specific student
async function switchToStudent(studentId, password) {
    try {
        const response = await fetch(`/api/students/switch/${studentId}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ password: password })
        });
        
        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.error || 'Failed to switch student');
        }
        
        document.getElementById('studentSwitchModal').style.display = 'none';
        await checkAuthStatus();
        alert('Successfully switched to the selected student!');
    } catch (error) {
        alert('Error switching student: ' + error.message);
    }
}

// Delete a student account
async function deleteStudent(studentId, studentName) {
    if (!confirm(`Are you sure you want to delete the account "${studentName}"? This will also delete all their time records. This action cannot be undone.`)) {
        return;
    }
    
    try {
        await apiCall(`/students/${studentId}`, 'DELETE');
        alert('Student account has been deleted.');
        // Refresh the modal
        await showStudentSwitchModal();
    } catch (error) {
        alert('Error deleting student: ' + error.message);
    }
}

// Sign out current student
async function signOut() {
    if (!confirm('Are you sure you want to sign out? Your records will be kept in the database.')) {
        return;
    }
    
    try {
        await apiCall('/logout', 'POST', {});
        alert('You have been signed out. Please log in again.');
        // Redirect to login page
        window.location.href = 'login.html';
    } catch (error) {
        alert('Error signing out: ' + error.message);
    }
}

// Set default date to today
function setDefaultDate() {
    const today = new Date().toISOString().split('T')[0];
    const dateInput = document.getElementById('date');
    dateInput.value = today;
    dateInput.max = today; // Prevent selecting future dates
}

// ==================== API HELPERS ====================

async function apiCall(endpoint, method = 'GET', body = null) {
    const options = {
        method,
        headers: { 'Content-Type': 'application/json' }
    };
    
    if (body) {
        options.body = JSON.stringify(body);
    }
    
    const response = await fetch(`${API_BASE}${endpoint}`, options);
    const data = await response.json();
    
    if (!response.ok) {
        throw new Error(data.error || 'An error occurred');
    }
    
    return data;
}

// ==================== STUDENT INFO FUNCTIONS ====================

// Handle student form submission (Create or Update)
document.getElementById('studentForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    
    try {
        const studentId = document.getElementById('studentId').value;
        const studentInfo = {
            name: document.getElementById('studentName').value,
            requiredHours: parseFloat(document.getElementById('requiredHours').value),
            company: document.getElementById('companyName').value
        };
        
        if (studentId) {
            // Update existing student
            await apiCall(`/students/${studentId}`, 'PUT', {
                name: studentInfo.name,
                company: studentInfo.company
            });
            alert('Profile updated successfully!');
        } else {
            // Create new student
            await apiCall('/students', 'POST', studentInfo);
            alert('Student information saved to database successfully!');
        }
        
        // Show DTR section
        document.getElementById('dtrSection').style.display = 'block';
        
        // Update display
        await loadStudentInfo();
        await updateSummary();
    } catch (error) {
        alert(error.message);
    }
});

// Load student info
let currentStudentId = null;

async function loadStudentInfo() {
    try {
        const student = await apiCall('/students/active');
        
        if (student) {
            currentStudentId = student.id;
            document.getElementById('studentId').value = student.id;
            document.getElementById('studentName').value = student.name;
            document.getElementById('requiredHours').value = student.required_hours;
            document.getElementById('companyName').value = student.company || '';
            
            // Update the section heading with student's name
            document.getElementById('studentSectionTitle').textContent = '👤 ' + student.name;
            
            document.getElementById('dtrSection').style.display = 'block';
        }
    } catch (error) {
        console.error('Error loading student:', error);
    }
}

// Load profile info for profile modal
async function loadProfileInfo() {
    try {
        const student = await apiCall('/students/active');
        
        if (student) {
            document.getElementById('profileName').value = student.name;
            document.getElementById('profileCompany').value = student.company || '';
            document.getElementById('profileRequiredHours').value = student.required_hours;
            
            // Clear credential form
            document.getElementById('currentPassword').value = '';
            document.getElementById('newUsername').value = '';
            document.getElementById('newPassword').value = '';
            document.getElementById('confirmPassword').value = '';
        }
    } catch (error) {
        console.error('Error loading profile:', error);
    }
}

// Reset student info (in settings)
document.getElementById('settingsResetStudentBtn').addEventListener('click', async () => {
    if (!confirm('Are you sure you want to reset student information? All records will be kept.')) {
        return;
    }
    
    try {
        await apiCall('/students/reset', 'POST', {});
        alert('Student reset successful! Please sign in again.');
        document.getElementById('settingsModal').style.display = 'none';
        await signOut();
    } catch (error) {
        alert('Error resetting student: ' + error.message);
    }
});

// ==================== DTR RECORD FUNCTIONS ====================

// Handle DTR form submission (CREATE)
document.getElementById('dtrForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    
    try {
        let date = document.getElementById('date').value;
        let timeIn = document.getElementById('timeIn').value;
        let timeOut = document.getElementById('timeOut').value;
        let isX2 = document.getElementById('isX2').checked;
        let isOT = document.getElementById('isOT').checked;
        
        // Validate date - only allow today or past dates (not future)
        const selectedDate = new Date(date);
        const today = new Date();
        today.setHours(23, 59, 59, 999); // End of today
        
        if (selectedDate > today) {
            alert('Error: You cannot add time records for future dates!');
            return;
        }
        
        // Time In: Round up to next hour (9:00 or above becomes 10:00)
        timeIn = roundTimeIn(timeIn);
        
        // Time Out: Keep as is (17:00 or above stays 17:00, round down if below)
        timeOut = roundTimeOut(timeOut);
        
        // Update the input fields to show rounded time
        document.getElementById('timeIn').value = timeIn;
        document.getElementById('timeOut').value = timeOut;
        
        // Validate time order
        if (timeIn >= timeOut) {
            alert('Error: Time Out must be after Time In!');
            return;
        }
        
        // Calculate hours
        const totalHours = calculateHours(timeIn, timeOut);
        const netHours = Math.max(0, totalHours - LUNCH_DEDUCTION);
        
        await apiCall('/records', 'POST', {
            date,
            timeIn,
            timeOut,
            totalHours,
            netHours,
            isX2,
            isOT
        });
        
        // Clear form and reload
        document.getElementById('dtrForm').reset();
        setDefaultDate();
        await loadRecords();
        await updateSummary();
        
        alert('Time record saved to database successfully!');
    } catch (error) {
        alert(error.message);
    }
});

// Load and display records (READ)
async function loadRecords() {
    try {
        const data = await apiCall('/student/summary');
        const records = data.records || [];
        const tbody = document.getElementById('dtrTableBody');
        const noRecords = document.getElementById('noRecords');
        
        tbody.innerHTML = '';
        
        if (records.length === 0) {
            noRecords.style.display = 'block';
            return;
        }
        
        noRecords.style.display = 'none';
        
        records.forEach(record => {
            // Calculate display hours (x2 if holiday)
            const displayHours = record.is_x2 ? record.net_hours * 2 : record.net_hours;
            const x2Label = record.is_x2 ? '<span class="option-badge x2">x2</span>' : '';
            const otLabel = record.is_ot ? '<span class="option-badge ot">OT</span>' : '';
            
            const row = document.createElement('tr');
            row.innerHTML = `
                <td>${formatDate(record.date)}</td>
                <td>${formatTime(record.time_in)}</td>
                <td>${formatTime(record.time_out)}</td>
                <td>${record.total_hours.toFixed(2)} hrs</td>
                <td><strong>${displayHours.toFixed(2)} hrs</strong> <small>(${record.is_x2 ? '2x ' : ''}-1hr lunch)</small></td>
                <td>${x2Label}${otLabel}</td>
                <td>
                    <div class="action-btns">
                        <button class="btn btn-sm btn-edit" onclick="editRecord(${record.id})">✏️ Edit</button>
                        <button class="btn btn-sm btn-delete" onclick="deleteRecord(${record.id})">🗑️ Delete</button>
                    </div>
                </td>
            `;
            tbody.appendChild(row);
        });
        
        // Also reload calendar
        loadRecordsForCalendar();
    } catch (error) {
        console.error('Error loading records:', error);
    }
}

// Calculate hours between two times
function calculateHours(timeIn, timeOut) {
    const [inHours, inMinutes] = timeIn.split(':').map(Number);
    const [outHours, outMinutes] = timeOut.split(':').map(Number);
    
    const inTotalMinutes = inHours * 60 + inMinutes;
    const outTotalMinutes = outHours * 60 + outMinutes;
    
    const diffMinutes = outTotalMinutes - inTotalMinutes;
    return diffMinutes / 60;
}

// Round Time In: Any minute past hour (x:01 or more) rounds up to next hour
// Example: 9:01 → 10:00, 10:01 → 11:00
// 9:00 stays as 9:00
function roundTimeIn(time) {
    const [hours, minutes] = time.split(':').map(Number);
    
    // If any minute past the hour (above :00), round up
    if (minutes > 0) {
        return `${(hours + 1).toString().padStart(2, '0')}:00`;
    }
    
    // If exactly on the hour, keep it
    return `${hours.toString().padStart(2, '0')}:00`;
}

// Time Out: Keep original (no rounding)
function roundTimeOut(time) {
    const [hours, minutes] = time.split(':').map(Number);
    
    // Return as HH:00 format (remove minutes)
    return `${hours.toString().padStart(2, '0')}:00`;
}

// Format time for display
function formatTime(time) {
    const [hours, minutes] = time.split(':');
    const hour = parseInt(hours);
    const ampm = hour >= 12 ? 'PM' : 'AM';
    const displayHour = hour > 12 ? hour - 12 : (hour === 0 ? 12 : hour);
    return `${displayHour}:${minutes} ${ampm}`;
}

// Format date for display
function formatDate(dateStr) {
    const date = new Date(dateStr + 'T00:00:00');
    return date.toLocaleDateString('en-US', {
        weekday: 'short',
        year: 'numeric',
        month: 'short',
        day: 'numeric'
    });
}

// ==================== CRUD OPERATIONS ====================

// DELETE record
async function deleteRecord(id) {
    if (!confirm('Are you sure you want to delete this time record?')) {
        return;
    }
    
    try {
        await apiCall(`/records/${id}`, 'DELETE');
        
        await loadRecords();
        await updateSummary();
        
        alert('Record deleted from database!');
    } catch (error) {
        alert(error.message);
    }
}

// EDIT record (UPDATE) - Opens edit modal
async function editRecord(id) {
    try {
        const data = await apiCall('/student/summary');
        const record = data.records.find(r => r.id === id);
        
        if (!record) {
            alert('Record not found!');
            return;
        }
        
        // Create edit modal
        const modal = document.createElement('div');
        modal.className = 'modal';
        modal.innerHTML = `
            <div class="modal-content">
                <h2>✏️ Edit Time Record</h2>
                <form id="editForm">
                    <div class="form-group">
                        <label for="editDate">Date:</label>
                        <input type="date" id="editDate" value="${record.date}" required>
                    </div>
                    <div class="form-group">
                        <label for="editTimeIn">Time In:</label>
                        <input type="time" id="editTimeIn" value="${record.time_in}" required>
                    </div>
                    <div class="form-group">
                        <label for="editTimeOut">Time Out:</label>
                        <input type="time" id="editTimeOut" value="${record.time_out}" required>
                    </div>
                    <div class="form-group checkbox-group">
                        <label for="editIsX2" class="checkbox-label">
                            <input type="checkbox" id="editIsX2" ${record.is_x2 ? 'checked' : ''}>
                            <span>🎉 x2 Holiday (double hours)</span>
                        </label>
                    </div>
                    <div class="form-group checkbox-group">
                        <label for="editIsOT" class="checkbox-label">
                            <input type="checkbox" id="editIsOT" ${record.is_ot ? 'checked' : ''}>
                            <span>🌙 Overtime (OT)</span>
                        </label>
                    </div>
                    <div class="modal-buttons">
                        <button type="submit" class="btn btn-success">Save Changes</button>
                        <button type="button" class="btn btn-danger" onclick="closeModal()">Cancel</button>
                    </div>
                </form>
            </div>
        `;
        
        // Add modal styles
        modal.style.cssText = `
            position: fixed;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            background: rgba(0,0,0,0.5);
            display: flex;
            justify-content: center;
            align-items: center;
            z-index: 1000;
        `;
        
        const modalContent = modal.querySelector('.modal-content');
        modalContent.style.cssText = `
            background: white;
            padding: 30px;
            border-radius: 15px;
            width: 90%;
            max-width: 400px;
        `;
        
        document.body.appendChild(modal);
        
        // Handle form submission
        document.getElementById('editForm').addEventListener('submit', async (e) => {
            e.preventDefault();
            
            let newDate = document.getElementById('editDate').value;
            let newTimeIn = document.getElementById('editTimeIn').value;
            let newTimeOut = document.getElementById('editTimeOut').value;
            let newIsX2 = document.getElementById('editIsX2').checked;
            let newIsOT = document.getElementById('editIsOT').checked;
            
            // Time In: Round up to next hour
            newTimeIn = roundTimeIn(newTimeIn);
            
            // Time Out: Keep as is (no rounding up)
            newTimeOut = roundTimeOut(newTimeOut);
            
            // Validate time order
            if (newTimeIn >= newTimeOut) {
                alert('Error: Time Out must be after Time In!');
                return;
            }
            
            // Calculate new hours
            const totalHours = calculateHours(newTimeIn, newTimeOut);
            const netHours = Math.max(0, totalHours - LUNCH_DEDUCTION);
            
            await apiCall(`/records/${id}`, 'PUT', {
                date: newDate,
                timeIn: newTimeIn,
                timeOut: newTimeOut,
                totalHours,
                netHours,
                isX2: newIsX2,
                isOT: newIsOT
            });
            
            closeModal();
            await loadRecords();
            await updateSummary();
            
            alert('Record updated in database!');
        });
    } catch (error) {
        alert(error.message);
    }
}

// Close modal
function closeModal() {
    const modal = document.querySelector('.modal');
    if (modal) {
        modal.remove();
    }
}

// ==================== SUMMARY FUNCTIONS ====================

// Update summary cards
async function updateSummary() {
    try {
        const data = await apiCall('/student/summary');
        
        if (!data.student) {
            return;
        }
        
        const summary = data.summary;
        const requiredHours = data.student.required_hours;
        
        // Update display
        document.getElementById('gainedHours').textContent = summary.gainedHours.toFixed(2);
        document.getElementById('remainingHours').textContent = summary.remainingHours.toFixed(2);
        document.getElementById('progressPercent').textContent = summary.progressPercent.toFixed(1) + '%';
        document.getElementById('progressFill').style.width = summary.progressPercent + '%';
        
        // Calculate days remaining (8 hours/day, Mon-Sat = 6 days/week)
        const hoursPerDay = 8; // Working 8 hours per day
        const daysRemaining = Math.ceil(summary.remainingHours / hoursPerDay);
        document.getElementById('daysRemaining').textContent = daysRemaining;
        
        // Calculate estimated end date based on working days (Mon-Sat)
        const estimatedEndDate = calculateEstimatedEndDate(daysRemaining);
        document.getElementById('estimatedEndDate').textContent = estimatedEndDate;
        
    } catch (error) {
        console.error('Error updating summary:', error);
    }
}

// Calculate estimated end date based on working days (Monday to Saturday)
function calculateEstimatedEndDate(workingDaysNeeded) {
    if (workingDaysNeeded <= 0) {
        return 'Completed!';
    }
    
    const today = new Date();
    let daysAdded = 0;
    let currentDate = new Date(today);
    
    while (daysAdded < workingDaysNeeded) {
        // Move to next day
        currentDate.setDate(currentDate.getDate() + 1);
        
        // Check if it's a working day (Monday = 1, Saturday = 6)
        const dayOfWeek = currentDate.getDay();
        if (dayOfWeek !== 0) { // Not Sunday
            daysAdded++;
        }
    }
    
    // Format the date
    return currentDate.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric'
    });
}

// ==================== EXPORT TO EXCEL ====================

// Export data to Excel
document.getElementById('exportExcelBtn').addEventListener('click', async () => {
    try {
        // Fetch all records and student info
        const data = await apiCall('/student/summary');
        const records = data.records || [];
        const student = data.student;
        const summary = data.summary;
        
        if (records.length === 0) {
            alert('No records to export! Please add time records first.');
            return;
        }
        
        // Group records by month
        const recordsByMonth = {};
        records.forEach(record => {
            const date = new Date(record.date + 'T00:00:00');
            const monthYear = `${date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}`;
            
            if (!recordsByMonth[monthYear]) {
                recordsByMonth[monthYear] = [];
            }
            recordsByMonth[monthYear].push(record);
        });
        
        // Create workbook and worksheet
        const wb = XLSX.utils.book_new();
        let wsData = [];
        
        // Add title
        wsData.push(['OJT Daily Time Record']);
        wsData.push([`Student: ${student.name}`]);
        wsData.push([`Company: ${student.company || 'N/A'}`]);
        wsData.push([`Required Hours: ${student.required_hours}`]);
        wsData.push([]);
        
        // Process each month
        Object.keys(recordsByMonth).forEach(monthYear => {
            const monthRecords = recordsByMonth[monthYear];
            
            // Add month header
            wsData.push([`Month of ${monthYear}`]);
            
            // Add column headers
            wsData.push(['Date', 'Time In', 'Time Out', 'Total Hours', 'x2/OT']);
            
            let monthTotal = 0;
            
            // Add records for this month
            monthRecords.forEach(record => {
                // Calculate display hours (x2 if holiday)
                const displayHours = record.is_x2 ? record.net_hours * 2 : record.net_hours;
                
                // Determine x2/OT status
                let x2OT = '';
                if (record.is_x2 && record.is_ot) {
                    x2OT = 'x2, OT';
                } else if (record.is_x2) {
                    x2OT = 'x2';
                } else if (record.is_ot) {
                    x2OT = 'OT';
                }
                
                wsData.push([
                    formatDate(record.date),
                    formatTime(record.time_in),
                    formatTime(record.time_out),
                    displayHours.toFixed(2),
                    x2OT
                ]);
                
                monthTotal += displayHours;
            });
            
            // Add month total
            wsData.push([`Total Hours for ${monthYear}`, '', '', monthTotal.toFixed(2), '']);
            wsData.push([]);
        });
        
        // Add summary section
        wsData.push(['===== SUMMARY =====']);
        wsData.push(['Total Hours of All Months', '', '', summary.gainedHours.toFixed(2), '']);
        wsData.push(['Remaining Hours', '', '', summary.remainingHours.toFixed(2), '']);
        
        // Calculate estimated end date
        const hoursPerDay = 8;
        const daysRemaining = Math.ceil(summary.remainingHours / hoursPerDay);
        const estimatedEndDate = calculateEstimatedEndDate(daysRemaining);
        wsData.push(['Expected Date End of OJT', '', '', estimatedEndDate, '']);
        
        // Create worksheet from data
        const ws = XLSX.utils.aoa_to_sheet(wsData);
        
        // Set column widths
        ws['!cols'] = [
            { wch: 25 }, // Date
            { wch: 15 }, // Time In
            { wch: 15 }, // Time Out
            { wch: 15 }, // Total Hours
            { wch: 15 }  // x2/OT
        ];
        
        // Append worksheet to workbook
        XLSX.utils.book_append_sheet(wb, ws, 'DTR');
        
        // Generate filename with student name and date
        const fileName = `DTR_${student.name.replace(/\s+/g, '_')}_${new Date().toISOString().split('T')[0]}.xlsx`;
        
        // Download the file
        XLSX.writeFile(wb, fileName);
        
        alert('Excel file exported successfully!');
    } catch (error) {
        console.error('Error exporting to Excel:', error);
        alert('Error exporting to Excel: ' + error.message);
    }
});

// ==================== EXPORT TO WORD DOCUMENT (DOCX) ====================

// Export data to Word Document with professional format
document.getElementById('exportPdfBtn').addEventListener('click', async () => {
    try {
        // Fetch all records and student info
        const data = await apiCall('/student/summary');
        const records = data.records || [];
        const student = data.student;
        const summary = data.summary;
        
        if (records.length === 0) {
            alert('No records to export! Please add time records first.');
            return;
        }
        
        const { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, AlignmentType, BorderStyle, HeadingLevel } = docx;
        
        // Calculate values
        const hoursPerDay = 8;
        const daysRemaining = Math.ceil(summary.remainingHours / hoursPerDay);
        const estimatedEndDate = calculateEstimatedEndDate(daysRemaining);
        
        // Current date
        const today = new Date().toLocaleDateString('en-US', {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric'
        });
        
        const genDate = new Date().toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
        
        // Group records by month
        const recordsByMonth = {};
        records.forEach(record => {
            const date = new Date(record.date + 'T00:00:00');
            const monthYear = `${date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}`;
            
            if (!recordsByMonth[monthYear]) {
                recordsByMonth[monthYear] = [];
            }
            recordsByMonth[monthYear].push(record);
        });
        
        // Function to create table rows for a month's records
        function createMonthTableRows(monthRecords) {
            const rows = [
                new TableRow({
                    children: [
                        new TableCell({
                            children: [new Paragraph({ children: [new TextRun({ text: 'Date', bold: true })] })],
                            shading: { fill: '667eea' }
                        }),
                        new TableCell({
                            children: [new Paragraph({ children: [new TextRun({ text: 'Time In', bold: true })] })],
                            shading: { fill: '667eea' }
                        }),
                        new TableCell({
                            children: [new Paragraph({ children: [new TextRun({ text: 'Time Out', bold: true })] })],
                            shading: { fill: '667eea' }
                        }),
                        new TableCell({
                            children: [new Paragraph({ children: [new TextRun({ text: 'Total Hours', bold: true })] })],
                            shading: { fill: '667eea' }
                        }),
                        new TableCell({
                            children: [new Paragraph({ children: [new TextRun({ text: 'Options', bold: true })] })],
                            shading: { fill: '667eea' }
                        })
                    ]
                })
            ];
            
            let monthTotal = 0;
            
            monthRecords.forEach(record => {
                const displayHours = record.is_x2 ? record.net_hours * 2 : record.net_hours;
                
                let x2OT = '';
                if (record.is_x2 && record.is_ot) {
                    x2OT = 'x2, OT';
                } else if (record.is_x2) {
                    x2OT = 'x2';
                } else if (record.is_ot) {
                    x2OT = 'OT';
                }
                
                rows.push(
                    new TableRow({
                        children: [
                            new TableCell({ children: [new Paragraph(formatDate(record.date))] }),
                            new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: formatTime(record.time_in), alignment: AlignmentType.CENTER })] })], alignment: AlignmentType.CENTER }),
                            new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: formatTime(record.time_out), alignment: AlignmentType.CENTER })] })], alignment: AlignmentType.CENTER }),
                            new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: displayHours.toFixed(2), bold: true, alignment: AlignmentType.RIGHT })] })], alignment: AlignmentType.RIGHT }),
                            new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: x2OT || '-', alignment: AlignmentType.CENTER })] })], alignment: AlignmentType.CENTER })
                        ]
                    })
                );
                
                monthTotal += displayHours;
            });
            
            return { rows, monthTotal };
        }
        
        // Create tables for each month
        const monthlyTables = [];
        Object.keys(recordsByMonth).forEach(monthYear => {
            const monthRecords = recordsByMonth[monthYear];
            const { rows, monthTotal } = createMonthTableRows(monthRecords);
            
            // Add total row for the month
            rows.push(
                new TableRow({
                    children: [
                        new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: `Total for ${monthYear}`, bold: true })] })], shading: { fill: 'e8f4f8' } }),
                        new TableCell({ children: [], shading: { fill: 'e8f4f8' } }),
                        new TableCell({ children: [], shading: { fill: 'e8f4f8' } }),
                        new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: monthTotal.toFixed(2), bold: true, alignment: AlignmentType.RIGHT })] })], shading: { fill: 'e8f4f8' }, alignment: AlignmentType.RIGHT }),
                        new TableCell({ children: [], shading: { fill: 'e8f4f8' } })
                    ]
                })
            );
            
            monthlyTables.push({ monthYear, rows });
        });
        
        // Create the document
        const doc = new Document({
            sections: [{
                properties: {},
                children: [
                    // Title
                    new Paragraph({
                        children: [
                            new TextRun({ text: 'DAILY TIME RECORD', bold: true, size: 48, color: '667eea' })
                        ],
                        alignment: AlignmentType.CENTER,
                        spacing: { after: 200 }
                    }),
                    
                    // Subtitle
                    new Paragraph({
                        children: [
                            new TextRun({ text: 'OJT Training Report', size: 24 })
                        ],
                        alignment: AlignmentType.CENTER,
                        spacing: { after: 400 }
                    }),
                    
                    // Student Information Section
                    new Paragraph({
                        children: [
                            new TextRun({ text: 'STUDENT INFORMATION', bold: true, size: 20, color: '667eea' })
                        ],
                        spacing: { before: 400, after: 200 }
                    }),
                    
                    // Student details table
                    new Table({
                        rows: [
                            new TableRow({
                                children: [
                                    new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: 'Name:', bold: true })] })], shading: { fill: 'f0f0f0' } }),
                                    new TableCell({ children: [new Paragraph(student.name)], colspan: 3 })
                                ]
                            }),
                            new TableRow({
                                children: [
                                    new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: 'Company:', bold: true })] })], shading: { fill: 'f0f0f0' } }),
                                    new TableCell({ children: [new Paragraph(student.company || 'N/A')], colspan: 3 })
                                ]
                            }),
                            new TableRow({
                                children: [
                                    new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: 'Required Hours:', bold: true })] })], shading: { fill: 'f0f0f0' } }),
                                    new TableCell({ children: [new Paragraph(`${student.required_hours} hours`)] }),
                                    new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: 'Date:', bold: true })] })], shading: { fill: 'f0f0f0' } }),
                                    new TableCell({ children: [new Paragraph(today)] })
                                ]
                            })
                        ],
                        width: { size: 100, type: WidthType.PERCENTAGE }
                    }),
                    
                    // Time Records Section
                    new Paragraph({
                        children: [
                            new TextRun({ text: 'TIME RECORDS', bold: true, size: 20, color: '667eea' })
                        ],
                        spacing: { before: 600, after: 200 }
                    }),
                    
                    // Monthly Tables - one table per month
                    ...(function() {
                        const result = [];
                        monthlyTables.forEach(({ monthYear, rows }, index) => {
                            // Month Header
                            result.push(
                                new Paragraph({
                                    children: [
                                        new TextRun({ text: monthYear, bold: true, size: 18, color: '333333' })
                                    ],
                                    spacing: { before: 400, after: 100 }
                                })
                            );
                            // Monthly Table
                            result.push(
                                new Table({
                                    rows: rows,
                                    width: { size: 100, type: WidthType.PERCENTAGE }
                                })
                            );
                            // Spacing between tables (except after last)
                            if (index < monthlyTables.length - 1) {
                                result.push(
                                    new Paragraph({ children: [new TextRun({ text: '' })], spacing: { after: 300 } })
                                );
                            }
                        });
                        return result;
                    })(),
                    
                    // Summary Section
                    new Paragraph({
                        children: [
                            new TextRun({ text: 'TRAINING SUMMARY', bold: true, size: 20, color: '667eea' })
                        ],
                        spacing: { before: 600, after: 200 }
                    }),
                    
                    // Summary table
                    new Table({
                        rows: [
                            new TableRow({
                                children: [
                                    new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: 'Total Hours Completed:', bold: true })] })], shading: { fill: 'f0f0f0' } }),
                                    new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: `${summary.gainedHours.toFixed(2)} hours`, bold: true, color: '11998e' })] })], colspan: 3 })
                                ]
                            }),
                            new TableRow({
                                children: [
                                    new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: 'Remaining Hours:', bold: true })] })], shading: { fill: 'f0f0f0' } }),
                                    new TableCell({ children: [new Paragraph(`${summary.remainingHours.toFixed(2)} hours`)], colspan: 3 })
                                ]
                            }),
                            new TableRow({
                                children: [
                                    new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: 'Progress:', bold: true })] })], shading: { fill: 'f0f0f0' } }),
                                    new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: `${summary.progressPercent.toFixed(1)}%`, bold: true })] })], colspan: 3 })
                                ]
                            }),
                            new TableRow({
                                children: [
                                    new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: 'Estimated Completion:', bold: true })] })], shading: { fill: 'f0f0f0' } }),
                                    new TableCell({ children: [new Paragraph(estimatedEndDate)], colspan: 3 })
                                ]
                            })
                        ],
                        width: { size: 100, type: WidthType.PERCENTAGE }
                    }),
                    
                    // Certification Section
                    new Paragraph({
                        children: [
                            new TextRun({ text: 'CERTIFICATION', bold: true, size: 20, color: '667eea' })
                        ],
                        spacing: { before: 600, after: 200 }
                    }),
                    
                    new Paragraph({
                        children: [
                            new TextRun({ text: 'This is to certify that the above data is a true and accurate record of the student\'s attendance and training hours completed at the company/organization.', italics: true })
                        ],
                        spacing: { after: 400 }
                    }),
                    
                    // Signature lines
                    new Table({
                        rows: [
                            new TableRow({
                                children: [
                                    new TableCell({ children: [], borders: { top: { style: BorderStyle.SINGLE, size: 1 }, bottom: { style: BorderStyle.SINGLE, size: 1 }, left: { style: BorderStyle.SINGLE, size: 1 }, right: { style: BorderStyle.SINGLE, size: 1 } } }),
                                    new TableCell({ children: [], borders: { top: { style: BorderStyle.SINGLE, size: 1 }, bottom: { style: BorderStyle.SINGLE, size: 1 }, left: { style: BorderStyle.SINGLE, size: 1 }, right: { style: BorderStyle.SINGLE, size: 1 } } })
                                ]
                            })
                        ],
                        width: { size: 100, type: WidthType.PERCENTAGE }
                    }),
                    
                    new Paragraph({
                        children: [
                            new TextRun({ text: 'Student Signature', size: 18 }),
                            new TextRun({ text: '                                                                                         ', size: 18 }),
                            new TextRun({ text: 'Supervisor/Company Seal', size: 18 })
                        ],
                        spacing: { after: 200 }
                    }),
                    
                    // Footer
                    new Paragraph({
                        children: [
                            new TextRun({ text: `Generated: ${genDate}`, color: '888888', size: 16 })
                        ],
                        alignment: AlignmentType.CENTER,
                        spacing: { before: 400 }
                    })
                ]
            }]
        });
        
        // Generate filename
        const fileName = `DTR_${student.name.replace(/\s+/g, '_')}_${new Date().toISOString().split('T')[0]}.docx`;
        
        // Download the document
        Packer.toBlob(doc).then(blob => {
            saveAs(blob, fileName);
            alert('Word document exported successfully!');
        });
        
    } catch (error) {
        console.error('Error exporting to Word:', error);
        alert('Error exporting to Word: ' + error.message);
    }
});

// ==================== ADDITIONAL UTILITY FUNCTIONS ====================

// Format hours for display
function formatHours(hours) {
    const wholeHours = Math.floor(hours);
    const minutes = Math.round((hours - wholeHours) * 60);
    
    if (minutes === 0) {
        return `${wholeHours} hrs`;
    }
    
    return `${wholeHours} hrs ${minutes} mins`;
}

// ==================== CALENDAR FUNCTIONS ====================

// Calendar state
let currentCalendarDate = new Date();
let recordsMap = {}; // Map of date -> records

// Initialize calendar
function initCalendar() {
    renderCalendar();
    setupCalendarEventListeners();
    loadRecordsForCalendar();
}

// Setup calendar event listeners
function setupCalendarEventListeners() {
    document.getElementById('prevMonth').addEventListener('click', () => {
        currentCalendarDate.setMonth(currentCalendarDate.getMonth() - 1);
        renderCalendar();
    });
    
    document.getElementById('nextMonth').addEventListener('click', () => {
        currentCalendarDate.setMonth(currentCalendarDate.getMonth() + 1);
        renderCalendar();
    });
    
    // Close date modal
    document.getElementById('closeDateModal').addEventListener('click', () => {
        document.getElementById('dateClickModal').style.display = 'none';
    });
    
    // Date click form submission
    document.getElementById('dateClickForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        await addRecordFromModal();
    });
    
    // View records button
    document.getElementById('viewDateRecords').addEventListener('click', () => {
        const modalDate = document.getElementById('modalDate').value;
        viewDateRecords(modalDate);
    });
    
    // Close modal when clicking outside
    document.getElementById('dateClickModal').addEventListener('click', (e) => {
        if (e.target.id === 'dateClickModal') {
            document.getElementById('dateClickModal').style.display = 'none';
        }
    });
}

// Load records for calendar
async function loadRecordsForCalendar() {
    try {
        const data = await apiCall('/student/summary');
        const records = data.records || [];
        
        // Build records map by date
        recordsMap = {};
        records.forEach(record => {
            if (!recordsMap[record.date]) {
                recordsMap[record.date] = [];
            }
            recordsMap[record.date].push(record);
        });
        
        renderCalendar();
    } catch (error) {
        console.error('Error loading records for calendar:', error);
    }
}

// Render the calendar
function renderCalendar() {
    const year = currentCalendarDate.getFullYear();
    const month = currentCalendarDate.getMonth();
    
    // Update header
    const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 
                        'July', 'August', 'September', 'October', 'November', 'December'];
    document.getElementById('currentMonthYear').textContent = `${monthNames[month]} ${year}`;
    
    // Get first day of month and total days
    const firstDay = new Date(year, month, 1).getDay();
    const totalDays = new Date(year, month + 1, 0).getDate();
    
    // Get previous month days
    const prevMonthDays = new Date(year, month, 0).getDate();
    
    // Get today's date
    const today = new Date();
    const todayStr = today.toISOString().split('T')[0];
    
    // Generate calendar days
    const calendarDays = document.getElementById('calendarDays');
    calendarDays.innerHTML = '';
    
    // Previous month days
    for (let i = firstDay - 1; i >= 0; i--) {
        const day = prevMonthDays - i;
        const dayEl = document.createElement('div');
        dayEl.className = 'calendar-day other-month';
        dayEl.innerHTML = `<span class="day-number">${day}</span>`;
        calendarDays.appendChild(dayEl);
    }
    
    // Current month days
    for (let day = 1; day <= totalDays; day++) {
        const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        const dayEl = document.createElement('div');
        dayEl.className = 'calendar-day';
        
        // Check if it's today
        if (dateStr === todayStr) {
            dayEl.classList.add('today');
        }
        
        // Check if there are records for this date
        if (recordsMap[dateStr] && recordsMap[dateStr].length > 0) {
            dayEl.classList.add('has-record');
            
            // Check if any record has x2 (holiday)
            const hasX2 = recordsMap[dateStr].some(r => r.is_x2);
            
            const totalHours = recordsMap[dateStr].reduce((sum, r) => {
                const hours = r.is_x2 ? r.net_hours * 2 : r.net_hours;
                return sum + hours;
            }, 0);
            
            // If x2 (holiday), use yellow color
            if (hasX2) {
                dayEl.classList.add('hours-x2'); // Yellow
            } else {
                // Color coding based on hours:
                // Red: < 7 hours, Green: 7-8 hours, Blue: > 8 hours
                if (totalHours < 7) {
                    dayEl.classList.add('hours-low'); // Red
                } else if (totalHours >= 7 && totalHours <= 8) {
                    dayEl.classList.add('hours-normal'); // Green
                } else {
                    dayEl.classList.add('hours-high'); // Blue
                }
            }
            
            dayEl.innerHTML = `
                <span class="day-number">${day}</span>
                <span class="day-hours">${totalHours.toFixed(1)}h${hasX2 ? ' (x2)' : ''}</span>
            `;
        } else {
            dayEl.innerHTML = `<span class="day-number">${day}</span>`;
        }
        
        // Add click event
        dayEl.addEventListener('click', () => openDateModal(dateStr));
        
        calendarDays.appendChild(dayEl);
    }
    
    // Fill remaining cells
    const totalCells = firstDay + totalDays;
    const remainingCells = 42 - totalCells; // 6 rows * 7 days
    for (let i = 1; i <= remainingCells; i++) {
        const dayEl = document.createElement('div');
        dayEl.className = 'calendar-day other-month';
        dayEl.innerHTML = `<span class="day-number">${i}</span>`;
        calendarDays.appendChild(dayEl);
    }
}

// Open date modal
function openDateModal(dateStr) {
    const modal = document.getElementById('dateClickModal');
    const dateInput = document.getElementById('modalDate');
    const titleEl = document.getElementById('selectedDateTitle');
    
    // Format date for display
    const date = new Date(dateStr + 'T00:00:00');
    const formattedDate = date.toLocaleDateString('en-US', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric'
    });
    
    titleEl.textContent = `📅 ${formattedDate}`;
    dateInput.value = dateStr;
    
    // Reset form
    document.getElementById('dateClickForm').reset();
    document.getElementById('modalTimeIn').value = '09:00';
    document.getElementById('modalTimeOut').value = '17:00';
    document.getElementById('modalIsX2').checked = false;
    document.getElementById('modalIsOT').checked = false;
    
    modal.style.display = 'flex';
}

// Add record from modal
async function addRecordFromModal() {
    try {
        let date = document.getElementById('modalDate').value;
        let timeIn = document.getElementById('modalTimeIn').value;
        let timeOut = document.getElementById('modalTimeOut').value;
        let isX2 = document.getElementById('modalIsX2').checked;
        let isOT = document.getElementById('modalIsOT').checked;
        
        // Validate date - only allow today or past dates (not future)
        const selectedDate = new Date(date);
        const today = new Date();
        today.setHours(23, 59, 59, 999); // End of today
        
        if (selectedDate > today) {
            alert('Error: You cannot add time records for future dates!');
            return;
        }
        
        // Time In: Round up to next hour
        timeIn = roundTimeIn(timeIn);
        
        // Time Out: Keep as is
        timeOut = roundTimeOut(timeOut);
        
        // Validate time order
        if (timeIn >= timeOut) {
            alert('Error: Time Out must be after Time In!');
            return;
        }
        
        // Calculate hours
        const totalHours = calculateHours(timeIn, timeOut);
        const netHours = Math.max(0, totalHours - LUNCH_DEDUCTION);
        
        await apiCall('/records', 'POST', {
            date,
            timeIn,
            timeOut,
            totalHours,
            netHours,
            isX2,
            isOT
        });
        
        // Close modal
        document.getElementById('dateClickModal').style.display = 'none';
        
        // Reload data
        await loadRecords();
        await loadRecordsForCalendar();
        await updateSummary();
        
        alert('Time record saved to database successfully!');
    } catch (error) {
        alert(error.message);
    }
}

// View records for a specific date
function viewDateRecords(dateStr) {
    const records = recordsMap[dateStr] || [];
    
    if (records.length === 0) {
        alert('No records for this date.');
        return;
    }
    
    let message = `Records for ${dateStr}:\n\n`;
    records.forEach((record, index) => {
        const hours = record.is_x2 ? record.net_hours * 2 : record.net_hours;
        message += `${index + 1}. ${formatTime(record.time_in)} - ${formatTime(record.time_out)}\n`;
        message += `   Net: ${hours.toFixed(2)} hrs${record.is_x2 ? ' (2x Holiday)' : ''}${record.is_ot ? ' (OT)' : ''}\n\n`;
    });
    
    alert(message);
}
