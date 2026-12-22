/**
 * TaskFlow — Main Application Entry Point
 * ---------------------------------------
 * Connects:
 *   1. Live Analog & Digital Clock (src/clock.js)
 *   2. Progress ring & dashboard statistics
 *   3. Task CRUD (add, edit, delete, complete, search, filter)
 *   4. LocalStorage persistence
 */

import { initClock } from './clock.js';

// Storage keys kept in one place so they are easy to inspect or change
const STORAGE_KEYS = {
  tasks: 'taskflow_tasks_v1',
  seeded: 'taskflow_seeded_v1',
};

// Starter tasks shown only on the user's very first visit (all start Active at 0%)
const STARTER_TASKS = [
  { id: 'starter-1', title: 'Review top priorities for today', priority: 'High', completed: false },
  { id: 'starter-2', title: 'Plan a focused 45-minute deep work block', priority: 'High', completed: false },
  { id: 'starter-3', title: 'Organize study notes and resources', priority: 'Medium', completed: false },
  { id: 'starter-4', title: 'Practice one core JavaScript concept', priority: 'Medium', completed: false },
  { id: 'starter-5', title: 'Check messages and clear quick follow-ups', priority: 'Low', completed: false },
  { id: 'starter-6', title: 'Reflect on progress and prepare tomorrow', priority: 'Low', completed: false },
];

// SVG progress ring circumference (radius = 58 in viewBox 140x140)
const PROGRESS_RING_CIRCUMFERENCE = 2 * Math.PI * 58;

// Application state
let tasks = [];
let activeFilter = 'all'; // 'all' | 'active' | 'completed'
let searchQuery = '';
let editingTaskId = null;
let successTimer = null;

// Cache DOM element references
const dom = {
  // Stats
  statTotal: document.getElementById('stat-total'),
  statCompleted: document.getElementById('stat-completed'),
  statRemaining: document.getElementById('stat-remaining'),
  statProgress: document.getElementById('stat-progress'),

  // Progress ring & bar section
  progressRingFill: document.getElementById('progress-ring-fill'),
  progressTrack: document.getElementById('progress-track'),
  progressFill: document.getElementById('progress-bar-fill'),
  progressPercentBadge: document.getElementById('progress-percent-badge'),
  progressCount: document.getElementById('progress-count'),
  motivationalMessage: document.getElementById('motivational-message'),

  // Add Task Form
  taskForm: document.getElementById('task-form'),
  taskTitleInput: document.getElementById('task-title-input'),
  taskErrorMsg: document.getElementById('task-error-msg'),
  taskCharCount: document.getElementById('task-char-count'),
  taskSuccessMsg: document.getElementById('task-success-msg'),

  // Search, Filters & List
  searchInput: document.getElementById('task-search-input'),
  btnClearSearch: document.getElementById('btn-clear-search'),
  filterTabs: Array.from(document.querySelectorAll('.filter-tab')),
  countAll: document.getElementById('count-all'),
  countActive: document.getElementById('count-active'),
  countCompleted: document.getElementById('count-completed'),
  taskList: document.getElementById('task-list'),
  emptyState: document.getElementById('task-empty-state'),
  emptyStateTitle: document.getElementById('empty-state-title'),
  emptyStateText: document.getElementById('empty-state-text'),

  // Edit Modal
  editModal: document.getElementById('edit-modal'),
  editForm: document.getElementById('edit-task-form'),
  editTitleInput: document.getElementById('edit-title-input'),
  editErrorMsg: document.getElementById('edit-error-msg'),
  btnCloseModal: document.getElementById('btn-close-modal'),
  btnCancelEdit: document.getElementById('btn-cancel-edit'),

  // Toasts
  toastContainer: document.getElementById('toast-container'),
};

/* ==========================================================================
   1. LocalStorage Helpers (with error handling)
   ========================================================================== */

function loadTasks() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.tasks);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.filter(
          (item) =>
            item &&
            typeof item.id === 'string' &&
            typeof item.title === 'string' &&
            ['High', 'Medium', 'Low'].includes(item.priority)
        );
      }
    }

    // Seed starter tasks only once on the very first visit
    if (!localStorage.getItem(STORAGE_KEYS.seeded)) {
      const seeded = STARTER_TASKS.map((t) => ({ ...t, createdAt: Date.now() }));
      localStorage.setItem(STORAGE_KEYS.seeded, 'true');
      localStorage.setItem(STORAGE_KEYS.tasks, JSON.stringify(seeded));
      return seeded;
    }
  } catch (error) {
    console.warn('Could not read from LocalStorage:', error);
  }
  return [];
}

function saveTasks() {
  try {
    localStorage.setItem(STORAGE_KEYS.tasks, JSON.stringify(tasks));
  } catch (error) {
    console.warn('Could not save to LocalStorage:', error);
    showToast('Unable to save tasks locally (storage may be full).');
  }
}

/* ==========================================================================
   2. Utility Helpers
   ========================================================================== */

function generateId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `task-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function validateTaskTitle(rawTitle) {
  const title = rawTitle.trim();
  if (!title) {
    return { valid: false, error: 'Please enter a task title.' };
  }
  if (title.length < 2) {
    return { valid: false, error: 'Task title must be at least 2 characters.' };
  }
  if (title.length > 120) {
    return { valid: false, error: 'Task title cannot exceed 120 characters.' };
  }
  return { valid: true, value: title };
}

function getSelectedRadioValue(name, fallback = 'Medium') {
  const checked = document.querySelector(`input[name="${name}"]:checked`);
  return checked ? checked.value : fallback;
}

function setRadioValue(name, value) {
  const target = document.querySelector(`input[name="${name}"][value="${value}"]`);
  if (target) target.checked = true;
}

function getMotivationalMessage(total, percentage) {
  if (total === 0) {
    return 'Add your first task to start organizing your day.';
  }
  if (percentage === 0) {
    return 'Focus starts with a single task. Complete your first item to build momentum.';
  }
  if (percentage < 25) {
    return 'Great start. Keep working steadily through your priorities.';
  }
  if (percentage < 50) {
    return 'Momentum is building. Stay focused one task at a time.';
  }
  if (percentage < 75) {
    return 'Over halfway done. Keep your pace and stay consistent.';
  }
  if (percentage < 100) {
    return 'Almost complete. Finish your remaining tasks strong.';
  }
  return 'All tasks completed! Great work staying focused today.';
}

function showToast(message, variant = 'default') {
  const toast = document.createElement('div');
  toast.className = `toast ${variant === 'success' ? 'toast-success' : ''}`;
  toast.textContent = message;
  dom.toastContainer.appendChild(toast);

  window.setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(8px)';
    toast.style.transition = 'opacity 220ms ease, transform 220ms ease';
    window.setTimeout(() => toast.remove(), 240);
  }, 2800);
}

function showInlineSuccess(message) {
  if (!dom.taskSuccessMsg) return;
  dom.taskSuccessMsg.textContent = message;
  dom.taskSuccessMsg.hidden = false;

  if (successTimer) window.clearTimeout(successTimer);
  successTimer = window.setTimeout(() => {
    dom.taskSuccessMsg.hidden = true;
  }, 3200);
}

/* ==========================================================================
   3. Stats & Progress Ring / Bar Updates
   ========================================================================== */

function computeStats() {
  const total = tasks.length;
  const completed = tasks.filter((t) => t.completed).length;
  const remaining = total - completed;
  const percentage = total === 0 ? 0 : Math.round((completed / total) * 100);
  return { total, completed, remaining, percentage };
}

function updateDashboard() {
  const stats = computeStats();

  // Stat cards
  dom.statTotal.textContent = String(stats.total);
  dom.statCompleted.textContent = String(stats.completed);
  dom.statRemaining.textContent = String(stats.remaining);
  dom.statProgress.textContent = `${stats.percentage}%`;

  // Filter tab counters
  dom.countAll.textContent = String(stats.total);
  dom.countActive.textContent = String(stats.remaining);
  dom.countCompleted.textContent = String(stats.completed);

  // Horizontal progress bar & labels
  dom.progressFill.style.width = `${stats.percentage}%`;
  dom.progressFill.classList.toggle('is-complete', stats.total > 0 && stats.percentage === 100);
  dom.progressTrack.setAttribute('aria-valuenow', String(stats.percentage));
  dom.progressPercentBadge.textContent = `${stats.percentage}%`;
  dom.progressCount.textContent = `${stats.completed} of ${stats.total} ${
    stats.total === 1 ? 'task' : 'tasks'
  } completed`;
  dom.motivationalMessage.textContent = getMotivationalMessage(stats.total, stats.percentage);

  // Circular SVG progress ring
  if (dom.progressRingFill) {
    const offset = PROGRESS_RING_CIRCUMFERENCE * (1 - stats.percentage / 100);
    dom.progressRingFill.style.strokeDasharray = `${PROGRESS_RING_CIRCUMFERENCE}`;
    dom.progressRingFill.style.strokeDashoffset = `${offset}`;
  }
}

/* ==========================================================================
   4. Render Task List
   ========================================================================== */

function getFilteredTasks() {
  const query = searchQuery.trim().toLowerCase();

  return tasks.filter((task) => {
    const matchesFilter =
      activeFilter === 'all' ||
      (activeFilter === 'active' && !task.completed) ||
      (activeFilter === 'completed' && task.completed);

    const matchesSearch = !query || task.title.toLowerCase().includes(query);
    return matchesFilter && matchesSearch;
  });
}

function createTaskElement(task) {
  const li = document.createElement('li');
  li.className = `task-item${task.completed ? ' is-completed' : ''}`;
  li.dataset.id = task.id;

  // Complete checkbox button
  const checkBtn = document.createElement('button');
  checkBtn.type = 'button';
  checkBtn.className = 'task-check';
  checkBtn.setAttribute(
    'aria-label',
    task.completed ? `Mark "${task.title}" as active` : `Mark "${task.title}" as completed`
  );
  checkBtn.setAttribute('aria-pressed', String(task.completed));
  checkBtn.innerHTML = `
    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M3 8.5L6.2 11.7L13 4.8" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />
    </svg>
  `;
  checkBtn.addEventListener('click', () => toggleTask(task.id));

  // Content area (safe textContent prevents XSS)
  const content = document.createElement('div');
  content.className = 'task-content';

  const titleEl = document.createElement('span');
  titleEl.className = 'task-title';
  titleEl.textContent = task.title;

  const badge = document.createElement('span');
  badge.className = `priority-badge priority-${task.priority.toLowerCase()}`;
  badge.textContent = task.priority;

  content.append(titleEl, badge);

  // Edit & Delete buttons
  const actions = document.createElement('div');
  actions.className = 'task-actions';

  const editBtn = document.createElement('button');
  editBtn.type = 'button';
  editBtn.className = 'icon-btn';
  editBtn.setAttribute('aria-label', `Edit "${task.title}"`);
  editBtn.title = 'Edit task';
  editBtn.innerHTML = `
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path d="M13.586 3.586a2 2 0 112.828 2.828l-9.5 9.5L3 17l1.086-3.914 9.5-9.5z" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>
  `;
  editBtn.addEventListener('click', () => openEditModal(task.id));

  const deleteBtn = document.createElement('button');
  deleteBtn.type = 'button';
  deleteBtn.className = 'icon-btn icon-btn-delete';
  deleteBtn.setAttribute('aria-label', `Delete "${task.title}"`);
  deleteBtn.title = 'Delete task';
  deleteBtn.innerHTML = `
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path d="M4.5 6H15.5M8 6V4.5C8 3.95 8.45 3.5 9 3.5H11C11.55 3.5 12 3.95 12 4.5V6M14 6V15.5C14 16.05 13.55 16.5 13 16.5H7C6.45 16.5 6 16.05 6 15.5V6" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>
  `;
  deleteBtn.addEventListener('click', () => deleteTask(task.id, li));

  actions.append(editBtn, deleteBtn);
  li.append(checkBtn, content, actions);
  return li;
}

function renderTaskList() {
  const filtered = getFilteredTasks();
  dom.taskList.innerHTML = '';

  if (filtered.length === 0) {
    dom.emptyState.hidden = false;
    if (tasks.length === 0) {
      dom.emptyStateTitle.textContent = 'No tasks yet';
      dom.emptyStateText.textContent =
        'Add your first task using the form to start organizing your day.';
    } else if (searchQuery.trim()) {
      dom.emptyStateTitle.textContent = 'No matching tasks';
      dom.emptyStateText.textContent =
        'Try a different search term or clear your search filter.';
    } else if (activeFilter === 'completed') {
      dom.emptyStateTitle.textContent = 'No completed tasks yet';
      dom.emptyStateText.textContent =
        'Check off a task to track your daily progress here.';
    } else {
      dom.emptyStateTitle.textContent = 'All caught up';
      dom.emptyStateText.textContent =
        'Every task is completed. Enjoy your accomplished day!';
    }
    return;
  }

  dom.emptyState.hidden = true;
  const fragment = document.createDocumentFragment();
  filtered.forEach((task) => fragment.appendChild(createTaskElement(task)));
  dom.taskList.appendChild(fragment);
}

/* ==========================================================================
   5. Task CRUD Actions
   ========================================================================== */

function addTask(title, priority) {
  const newTask = {
    id: generateId(),
    title,
    priority,
    completed: false,
    createdAt: Date.now(),
  };

  tasks.unshift(newTask);
  saveTasks();
  renderTaskList();
  updateDashboard();
  showInlineSuccess(`Added "${title}" (${priority} priority).`);
  showToast('Task added to your workspace.', 'success');
}

function toggleTask(taskId) {
  const target = tasks.find((t) => t.id === taskId);
  if (!target) return;

  target.completed = !target.completed;
  saveTasks();
  renderTaskList();
  updateDashboard();

  const allComplete = tasks.length > 0 && tasks.every((t) => t.completed);
  if (allComplete) {
    showToast('All tasks completed! Great work today.', 'success');
  } else if (target.completed) {
    showToast('Task marked complete.', 'success');
  }
}

function deleteTask(taskId, listElement) {
  const index = tasks.findIndex((t) => t.id === taskId);
  if (index === -1) return;

  const removeNow = () => {
    tasks = tasks.filter((t) => t.id !== taskId);
    saveTasks();
    renderTaskList();
    updateDashboard();
    showToast('Task deleted.');
  };

  if (listElement) {
    listElement.classList.add('is-removing');
    window.setTimeout(removeNow, 210);
  } else {
    removeNow();
  }
}

/* ==========================================================================
   6. Edit Task Modal
   ========================================================================== */

function openEditModal(taskId) {
  const task = tasks.find((t) => t.id === taskId);
  if (!task) return;

  editingTaskId = taskId;
  dom.editTitleInput.value = task.title;
  dom.editTitleInput.classList.remove('is-invalid');
  dom.editErrorMsg.textContent = '';
  setRadioValue('edit-priority', task.priority);

  dom.editModal.hidden = false;
  window.setTimeout(() => dom.editTitleInput.focus(), 40);
}

function closeEditModal() {
  editingTaskId = null;
  dom.editModal.hidden = true;
}

/* ==========================================================================
   7. Event Wiring
   ========================================================================== */

function bindEvents() {
  // Character counter & clear validation on typing
  dom.taskTitleInput.addEventListener('input', () => {
    const length = dom.taskTitleInput.value.length;
    dom.taskCharCount.textContent = `${length}/120`;
    if (dom.taskTitleInput.classList.contains('is-invalid')) {
      dom.taskTitleInput.classList.remove('is-invalid');
      dom.taskErrorMsg.textContent = '';
    }
  });

  // Add Task Form submit
  dom.taskForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const validation = validateTaskTitle(dom.taskTitleInput.value);

    if (!validation.valid) {
      dom.taskErrorMsg.textContent = validation.error;
      dom.taskTitleInput.classList.remove('is-invalid');
      // Force reflow so the shake animation replays cleanly
      void dom.taskTitleInput.offsetWidth;
      dom.taskTitleInput.classList.add('is-invalid');
      dom.taskTitleInput.focus();
      return;
    }

    const priority = getSelectedRadioValue('task-priority', 'Medium');
    addTask(validation.value, priority);

    dom.taskForm.reset();
    setRadioValue('task-priority', 'Medium');
    dom.taskCharCount.textContent = '0/120';
    dom.taskErrorMsg.textContent = '';
    dom.taskTitleInput.focus();
  });

  // Live search
  dom.searchInput.addEventListener('input', () => {
    searchQuery = dom.searchInput.value;
    dom.btnClearSearch.hidden = !searchQuery.length;
    renderTaskList();
  });

  dom.btnClearSearch.addEventListener('click', () => {
    searchQuery = '';
    dom.searchInput.value = '';
    dom.btnClearSearch.hidden = true;
    dom.searchInput.focus();
    renderTaskList();
  });

  // Filter tabs
  dom.filterTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      activeFilter = tab.dataset.filter;
      dom.filterTabs.forEach((btn) => {
        const isActive = btn === tab;
        btn.classList.toggle('is-active', isActive);
        btn.setAttribute('aria-selected', String(isActive));
      });
      renderTaskList();
    });
  });

  // Edit modal events
  dom.editTitleInput.addEventListener('input', () => {
    if (dom.editTitleInput.classList.contains('is-invalid')) {
      dom.editTitleInput.classList.remove('is-invalid');
      dom.editErrorMsg.textContent = '';
    }
  });

  dom.editForm.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!editingTaskId) return;

    const validation = validateTaskTitle(dom.editTitleInput.value);
    if (!validation.valid) {
      dom.editErrorMsg.textContent = validation.error;
      dom.editTitleInput.classList.add('is-invalid');
      dom.editTitleInput.focus();
      return;
    }

    const task = tasks.find((t) => t.id === editingTaskId);
    if (task) {
      task.title = validation.value;
      task.priority = getSelectedRadioValue('edit-priority', task.priority);
      saveTasks();
      renderTaskList();
      showToast('Task updated.', 'success');
    }

    closeEditModal();
  });

  dom.btnCloseModal.addEventListener('click', closeEditModal);
  dom.btnCancelEdit.addEventListener('click', closeEditModal);
  dom.editModal.addEventListener('click', (event) => {
    if (event.target === dom.editModal) closeEditModal();
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !dom.editModal.hidden) {
      closeEditModal();
    }
  });
}

/* ==========================================================================
   8. Initialize App
   ========================================================================== */

function init() {
  // Initialize circular progress ring stroke before first update
  if (dom.progressRingFill) {
    dom.progressRingFill.style.strokeDasharray = `${PROGRESS_RING_CIRCUMFERENCE}`;
    dom.progressRingFill.style.strokeDashoffset = `${PROGRESS_RING_CIRCUMFERENCE}`;
  }

  // Start real-time analog & digital clock
  initClock();

  // Load saved tasks from LocalStorage and render initial state
  tasks = loadTasks();
  bindEvents();
  renderTaskList();
  updateDashboard();
}

init();
