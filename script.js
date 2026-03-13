/**
 * script.js - Context-Aware Adaptive Study Planner
 * Handles core application logic: subject management, adaptive scheduling, and UI updates.
 */

// Application State
let subjects = [];
let generatedSchedule = [];
let totalTasksCompleted = 0;
let totalTasksAssigned = 0;

// DOM Elements
const form = document.getElementById('subjectForm');
const subjectsContainer = document.getElementById('subjectsContainer');
const generateBtn = document.getElementById('generateBtn');
const scheduleContainer = document.getElementById('scheduleContainer');
const dailyHoursInput = document.getElementById('dailyHours');
const overallProgressBar = document.getElementById('overallProgressBar');
const overallProgressText = document.getElementById('overallProgressText');
const currentDateDisplay = document.getElementById('currentDateDisplay');

// Initialize Dashboard
function init() {
    // Set current date
    const options = { weekday: 'long', year: 'numeric', month: 'short', day: 'numeric' };
    currentDateDisplay.innerText = new Date().toLocaleDateString('en-US', options);

    // Fade-in observer for scroll animations
    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('visible');
            }
        });
    }, { threshold: 0.1 });

    document.querySelectorAll('.fade-in').forEach(el => observer.observe(el));
}

// Ensure the form doesn't actually submit to a server (SPA behavior)
form.addEventListener('submit', function(e) {
    e.preventDefault();
    
    const name = document.getElementById('subName').value.trim();
    const dateStr = document.getElementById('subDate').value;
    const diff = parseInt(document.getElementById('subDiff').value);
    
    if(!name || !dateStr) return;

    const examDate = new Date(dateStr);
    const today = new Date();
    today.setHours(0,0,0,0);
    
    // Quick validation
    if(examDate <= today) {
        alert("Exam date must be in the future!");
        return;
    }

    const subject = {
        id: Date.now().toString(),
        name: name,
        examDate: examDate,
        difficulty: diff, // 1 - 10
    };

    subjects.push(subject);
    
    // Reset form
    form.reset();
    document.getElementById('diffVal').innerText = "5";
    
    updateUI();
});

// Update the Subjects List UI
function updateUI() {
    subjectsContainer.innerHTML = '';
    
    if (subjects.length === 0) {
        subjectsContainer.innerHTML = '<div class="empty-state">No subjects added yet.</div>';
        generateBtn.classList.add('hidden');
        return;
    }

    generateBtn.classList.remove('hidden');

    subjects.forEach(sub => {
        // Calculate days left
        const today = new Date();
        const diffTime = Math.abs(sub.examDate - today);
        const daysLeft = Math.max(1, Math.ceil(diffTime / (1000 * 60 * 60 * 24)));

        const div = document.createElement('div');
        div.className = 'subject-item';
        div.innerHTML = `
            <div class="subject-info">
                <h4>${sub.name}</h4>
                <div class="subject-meta">
                    <span><i class="fa-regular fa-clock"></i> ${daysLeft} days left</span>
                    <span><i class="fa-solid fa-chart-bar"></i> Diff: ${sub.difficulty}/10</span>
                </div>
            </div>
            <button class="delete-btn" onclick="deleteSubject('${sub.id}')">
                <i class="fa-solid fa-trash"></i>
            </button>
        `;
        subjectsContainer.appendChild(div);
    });
}

// Delete a subject from the list
window.deleteSubject = function(id) {
    subjects = subjects.filter(s => s.id !== id);
    updateUI();
};

// Adaptive Scheduling Algorithm
// Weighs urgency (days left) and difficulty to distribute daily study hours.
generateBtn.addEventListener('click', () => {
    if(subjects.length === 0) return;

    let availableHours = parseInt(dailyHoursInput.value) || 4;
    
    // Step 1: Context Analysis (Calculate priority weight for each subject)
    // Formula: Weight = (Difficulty / 10) * (MaxPriorityMultiplier / DaysLeft)
    // Higher weight means more urgent/difficult -> needs more time today.
    
    let totalWeight = 0;
    const today = new Date();
    
    const analyzedSubjects = subjects.map(sub => {
        const diffTime = Math.abs(sub.examDate - today);
        const daysLeft = Math.max(1, Math.ceil(diffTime / (1000 * 60 * 60 * 24)));
        
        let weight = (sub.difficulty) / daysLeft;
        totalWeight += weight;
        
        return {
            ...sub,
            daysLeft,
            weight
        };
    });

    // Step 2: Scheduling Allocation
    generatedSchedule = [];
    totalTasksAssigned = 0;
    totalTasksCompleted = 0;

    analyzedSubjects.sort((a, b) => b.weight - a.weight).forEach(sub => {
        // Allocate hours proportionally based on weight.
        let hoursAssigned = Math.round((sub.weight / totalWeight) * availableHours);
        
        // Ensure at least 1 hour if fractional allocation rounds down, 
        // as long as we still have time, else 0.
        // Or for simpler prototype: allow 0 if total time is too small compared to many subjects.
        
        // Let's ensure minimum 1 hour per prioritized subject until hours run out block by block.
        if (hoursAssigned < 1 && availableHours > 0) hoursAssigned = 1;
        
        if (hoursAssigned > availableHours) hoursAssigned = availableHours;

        if (hoursAssigned > 0) {
            generatedSchedule.push({
                taskId: 'task_' + Math.random().toString(36).substr(2, 9),
                subjectId: sub.id,
                subjectName: sub.name,
                duration: hoursAssigned,
                completed: false
            });
            availableHours -= hoursAssigned;
            totalTasksAssigned++;
        }
    });

    renderSchedule();
    updateProgressDisplay();
});

// Render the generated schedule
function renderSchedule() {
    scheduleContainer.innerHTML = '';
    
    if (generatedSchedule.length === 0) {
        scheduleContainer.innerHTML = `
            <div class="empty-state">
                <i class="fa-solid fa-moon big-icon"></i>
                <p>Not enough available hours or no immediate study needed today.</p>
            </div>
        `;
        return;
    }

    generatedSchedule.forEach((task, index) => {
        const div = document.createElement('div');
        div.className = `schedule-card ${task.completed ? 'completed' : ''}`;
        div.style.animationDelay = `${index * 0.1}s`;
        
        div.innerHTML = `
            <div class="schedule-details">
                <div class="schedule-time"><i class="fa-solid fa-hourglass-half"></i> ${task.duration} Hour(s) Session</div>
                <h4>${task.subjectName}</h4>
                <div class="schedule-meta">Recommended Contextual Priority</div>
            </div>
            <div class="schedule-action">
                <label class="cb-wrapper">
                    <input type="checkbox" class="cb-input" ${task.completed ? 'checked' : ''} onchange="toggleTask('${task.taskId}', this.checked)">
                </label>
            </div>
        `;
        scheduleContainer.appendChild(div);
    });
}

// Handle task completion
window.toggleTask = function(taskId, isCompleted) {
    const task = generatedSchedule.find(t => t.taskId === taskId);
    if (task) {
        task.completed = isCompleted;
        if (isCompleted) {
            totalTasksCompleted++;
        } else {
            totalTasksCompleted--;
        }
        
        // Re-render schedule to update UI states
        renderSchedule();
        updateProgressDisplay();
    }
};

// Update Global Progress Bar
function updateProgressDisplay() {
    if (totalTasksAssigned === 0) {
        overallProgressBar.style.width = '0%';
        overallProgressText.innerText = '0%';
        return;
    }

    const percentage = Math.round((totalTasksCompleted / totalTasksAssigned) * 100);
    overallProgressBar.style.width = `${percentage}%`;
    overallProgressText.innerText = `${percentage}%`;
    
    // Color transitions based on completion
    if(percentage === 100) {
        overallProgressBar.style.background = 'var(--success)';
    } else {
        overallProgressBar.style.background = 'linear-gradient(90deg, var(--secondary), var(--primary))';
    }
}

// Smooth scrolling for Anchor Links
document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', function (e) {
        e.preventDefault();
        const target = document.querySelector(this.getAttribute('href'));
        if (target) {
            target.scrollIntoView({
                behavior: 'smooth',
                block: 'start'
            });
        }
    });
});

// Run Init
window.onload = init;
