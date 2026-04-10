'use strict';

const card          = document.querySelector('[data-testid="test-todo-card"]');
const checkbox      = document.getElementById('todo-complete');
const titleEl       = document.querySelector('[data-testid="test-todo-title"]');
const statusBadge   = document.querySelector('[data-testid="test-todo-status"]');
const timeEl        = document.getElementById('time-remaining-display');
const deleteModal   = document.getElementById('delete-modal');

// Due Date
const DUE_DATE = new Date('2026-05-01T18:00:00Z');

// Time remaining
function updateTimeRemaining() {
  const diffMs = DUE_DATE.getTime() - Date.now();
  const absMs = Math.abs(diffMs);

  const minutes = Math.floor(absMs / 60000);
  const hours = Math.floor(absMs / 3600000);
  const days = Math.floor(absMs / 86400000);

  let text = '';
  if (diffMs <= 0) {
    text = minutes < 1 ? 'Due now!' : `Overdue by ${hours > 0 ? hours + 'h' : minutes + 'm'}`;
  } else {
    if (days > 0) text = `Due in ${days} day${days === 1 ? '' : 's'}`;
    else if (hours > 0) text = `Due in ${hours} hour${hours === 1 ? '' : 's'}`;
    else text = `Due in ${minutes} minute${minutes === 1 ? '' : 's'}`;
  }

  timeEl.textContent = text;
}

// Checkbox toggle handler
function toggleTaskCompletion(isDone) {
  if (isDone) {
    card.classList.add('is-done');
    statusBadge.textContent = 'Complete';
    statusBadge.className = 'badge badge-done';
  } else {
    card.classList.remove('is-done');
    statusBadge.textContent = 'In Progress';
    statusBadge.className = 'badge badge-in-progress';
  }
}

checkbox.addEventListener('change', (e) => toggleTaskCompletion(e.target.checked));

// Edit/Delete Interactions
function handleEdit() {
  console.log('Editing task:', titleEl.textContent);
  alert('Edit mode activated');
}

function handleDelete() {
  console.log('Deleting task:', titleEl.textContent);
  alert('Task deleted');
}


// Initialize
updateTimeRemaining();
setInterval(updateTimeRemaining, 60000);

// Global exports
window.handleEdit = handleEdit;
window.handleDelete = handleDelete;
