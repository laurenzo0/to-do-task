'use strict';

const card = document.getElementById('todo-item-card');
const viewMode = document.getElementById('todo-view-mode');
const editMode = document.getElementById('todo-edit-mode');
const editForm = document.getElementById('todo-edit-mode');

const checkbox = document.getElementById('todo-complete');
const titleEl = document.querySelector('[data-testid="test-todo-title"]');
const descriptionEl = document.getElementById('todo-description-text');
const descriptionContainer = document.getElementById('todo-description-container');
const expandBtn = document.getElementById('todo-expand-btn');
const timeEl = document.getElementById('time-remaining-display');
const dueDateLabel = document.querySelector('.due-date');

const statusSelect = document.getElementById('todo-status-select');
const priorityIndicator = document.getElementById('todo-priority-indicator');
const overdueBadge = document.getElementById('todo-overdue-badge');
const editBtn = document.getElementById('todo-edit-btn');

// Form inputs
const inputTitle = document.getElementById('edit-title');
const inputDescription = document.getElementById('edit-description');
const inputPriority = document.getElementById('edit-priority');
const inputDueDate = document.getElementById('edit-due-date');
const deleteModal = document.getElementById('delete-modal');

// Global State
let DUE_DATE = new Date('2026-05-01T18:00:00Z');
let priority = 'High';
let status = 'In Progress'; // Pending, In Progress, Done

// Snapshot of values before entering edit — used by Cancel to restore
let snapshot = null;

// Focus-trap cleanup reference
let trapCleanup = null;

// Time remaining
function updateTimeRemaining() {
  if (status === 'Done') {
    timeEl.textContent = 'Completed';
    overdueBadge.style.display = 'none';
    return;
  }

  const diffMs = DUE_DATE.getTime() - Date.now();
  const absMs = Math.abs(diffMs);

  const minutes = Math.floor(absMs / 60000);
  const hours = Math.floor(absMs / 3600000);
  const days = Math.floor(absMs / 86400000);
  
  const isOverdue = diffMs <= 0;

  if (isOverdue) {
    overdueBadge.style.display = 'inline-block';
    
    if (days > 0) timeEl.textContent = `Overdue by ${days} day${days === 1 ? '' : 's'}`;
    else if (hours > 0) timeEl.textContent = `Overdue by ${hours} hour${hours === 1 ? '' : 's'}`;
    else timeEl.textContent = `Overdue by ${minutes} minute${minutes === 1 ? '' : 's'}`;
    
    if (Math.floor(absMs / 60000) === 0) timeEl.textContent = 'Due now!';
    
  } else {
    overdueBadge.style.display = 'none';
    if (days > 0) timeEl.textContent = `Due in ${days} day${days === 1 ? '' : 's'}`;
    else if (hours > 0) timeEl.textContent = `Due in ${hours} hour${hours === 1 ? '' : 's'}`;
    else timeEl.textContent = `Due in ${minutes} minute${minutes === 1 ? '' : 's'}`;
  }
}

// Status Sync
function setStatus(newStatus) {
  status = newStatus;
  statusSelect.value = status;
  
  statusSelect.className = `status-select select-${status.toLowerCase().replace(' ', '-')}`;
  
  if (status === 'Done') {
    checkbox.checked = true;
    card.classList.add('is-done');
  } else {
    checkbox.checked = false;
    card.classList.remove('is-done');
    // intentionally didn't auto-hide the panel here so the user isn't confused if they uncheck a task briefly
  }
  
  updateTimeRemaining();
}

checkbox.addEventListener('change', (e) => {
  if (e.target.checked) setStatus('Done');
  else setStatus('Pending');
});

statusSelect.addEventListener('change', (e) => {
  setStatus(e.target.value);
});


// Expand/Collapse Logic
let isExpanded = false;

// Updates only the text label of the toggle, preserving the icon <span>
function setExpandLabel(text) {
  // Find or create the text node that follows the icon span
  const icon = expandBtn.querySelector('span[aria-hidden]');
  // Remove any existing plain text nodes
  Array.from(expandBtn.childNodes)
    .filter(n => n.nodeType === Node.TEXT_NODE)
    .forEach(n => n.remove());
  // Append the new label after the icon
  const label = document.createTextNode(' ' + text);
  if (icon) icon.after(label);
  else expandBtn.appendChild(label);
}

function checkDescriptionLength() {
  descriptionContainer.classList.add('clamped');
  isExpanded = false;
  expandBtn.setAttribute('aria-expanded', 'false');
  setExpandLabel('Show more');

  const actualHeight = descriptionContainer.scrollHeight;
  const clampedHeight = descriptionContainer.clientHeight;

  if (actualHeight > clampedHeight) {
    expandBtn.hidden = false;
  } else {
    expandBtn.hidden = true;
  }
}

expandBtn.addEventListener('click', () => {
  isExpanded = !isExpanded;
  if (isExpanded) {
    descriptionContainer.classList.remove('clamped');
    expandBtn.setAttribute('aria-expanded', 'true');
    setExpandLabel('Show less');
  } else {
    descriptionContainer.classList.add('clamped');
    expandBtn.setAttribute('aria-expanded', 'false');
    setExpandLabel('Show more');
  }
});


// ─ Focus Trap ──
// Keeps keyboard focus cycling within a container while it is open.
function trapFocus(container) {
  const FOCUSABLE = [
    'a[href]', 'button:not([disabled])', 'input:not([disabled])',
    'select:not([disabled])', 'textarea:not([disabled])',
    '[tabindex]:not([tabindex="-1"])'
  ].join(',');

  function getFocusable() {
    return Array.from(container.querySelectorAll(FOCUSABLE))
      .filter(el => !el.closest('[hidden]'));
  }

  function handleKeydown(e) {
    if (e.key === 'Escape') {
      e.preventDefault();
      handleCancel();
      return;
    }
    if (e.key !== 'Tab') return;

    const focusable = getFocusable();
    if (!focusable.length) { e.preventDefault(); return; }

    const first = focusable[0];
    const last  = focusable[focusable.length - 1];

    if (e.shiftKey) {
      if (document.activeElement === first) { e.preventDefault(); last.focus(); }
    } else {
      if (document.activeElement === last)  { e.preventDefault(); first.focus(); }
    }
  }

  container.addEventListener('keydown', handleKeydown);
  // Return a cleanup function
  return () => container.removeEventListener('keydown', handleKeydown);
}


// ── Edit Mode ──
function handleEdit() {
  // Capture snapshot BEFORE populating inputs so Cancel can truly restore
  snapshot = {
    title:       titleEl.textContent,
    description: descriptionEl.textContent.trim(),
    priority,
    dueDate:     new Date(DUE_DATE),
    dueDateLabel: dueDateLabel.textContent,
  };

  inputTitle.value       = snapshot.title;
  inputDescription.value = snapshot.description;
  inputPriority.value    = snapshot.priority;

  // Convert UTC date to local datetime-local string
  const offset   = DUE_DATE.getTimezoneOffset() * 60000;
  const localIso = new Date(DUE_DATE - offset).toISOString().slice(0, 16);
  inputDueDate.value = localIso;

  viewMode.hidden = true;
  editMode.hidden = false;

  // Activate focus trap and move focus to first field
  trapCleanup = trapFocus(editMode);
  inputTitle.focus();
}

function handleCancel() {
  if (!snapshot) return;

  // Restore all display values to the snapshot
  titleEl.textContent         = snapshot.title;
  descriptionEl.textContent   = snapshot.description;
  priority                    = snapshot.priority;
  DUE_DATE                    = snapshot.dueDate;
  dueDateLabel.textContent    = snapshot.dueDateLabel;

  priorityIndicator.textContent = priority;
  priorityIndicator.className   = `badge badge-${priority.toLowerCase()}`;

  snapshot = null;

  // Remove focus trap
  if (trapCleanup) { trapCleanup(); trapCleanup = null; }

  editMode.hidden = true;
  viewMode.hidden = false;
  editBtn.focus();

  updateTimeRemaining();
  setTimeout(checkDescriptionLength, 0);
}

function handleDelete() {
  const modal = document.getElementById('delete-modal');
  if (modal) { modal.hidden = false; modal.querySelector('button')?.focus(); }
  else confirmDelete();
}

function closeDeleteModal() {
  const modal = document.getElementById('delete-modal');
  if (modal) modal.hidden = true;
  editBtn.focus();
}

function confirmDelete() {
  const modal = document.getElementById('delete-modal');
  if (modal) modal.hidden = true;
  
  // Hide the task card itself
  card.style.display = 'none';

  showAddTaskPanel();
}

// ── Add Task Panel ──────────────────────────────────────────────────────────
const addTaskPanel = document.getElementById('add-task-panel');
const addTaskForm = document.getElementById('add-task-form');

function showAddTaskPanel() {
  if (addTaskPanel) {
    addTaskPanel.hidden = false;
    addTaskForm?.querySelector('input')?.focus();
  }
}

function closeAddTaskPanel() {
  if (addTaskPanel) addTaskPanel.hidden = true;
  if (card.style.display !== 'none') {
    checkbox.focus();
  }
}

if (addTaskForm) {
  addTaskForm.addEventListener('submit', (e) => {
    e.preventDefault();
    alert('New task added!');
    addTaskForm.reset();
    closeAddTaskPanel();
  });
}

editForm.addEventListener('submit', (e) => {
  e.preventDefault();

  // Apply all edits to display
  titleEl.textContent       = inputTitle.value.trim();
  descriptionEl.textContent = inputDescription.value.trim();

  priority = inputPriority.value;
  priorityIndicator.textContent = priority;
  priorityIndicator.className   = `badge badge-${priority.toLowerCase()}`;

  DUE_DATE = new Date(inputDueDate.value);
  const options = { month: 'short', day: 'numeric', year: 'numeric' };
  dueDateLabel.textContent = `Due ${DUE_DATE.toLocaleDateString('en-US', options)}`;
  dueDateLabel.setAttribute('datetime', DUE_DATE.toISOString());

  snapshot = null; // Changes committed — clear snapshot

  // Remove focus trap
  if (trapCleanup) { trapCleanup(); trapCleanup = null; }

  editMode.hidden = true;
  viewMode.hidden = false;

  updateTimeRemaining();
  setTimeout(checkDescriptionLength, 0);
  editBtn.focus(); // Return focus to Edit button
});


// ── Initialize ──
window.addEventListener('DOMContentLoaded', () => {
  updateTimeRemaining();
  setInterval(updateTimeRemaining, 30000);
  checkDescriptionLength();
  setStatus('In Progress');
});

// Global exports for onclick HTML attributes
window.handleEdit   = handleEdit;
window.handleDelete = handleDelete;
window.handleCancel = handleCancel;
window.closeDeleteModal = closeDeleteModal;
window.confirmDelete = confirmDelete;
window.closeAddTaskPanel = closeAddTaskPanel;

