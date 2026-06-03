// ===== DOM 요소 참조 =====
const todoInput          = document.getElementById('todo-input');
const addBtn             = document.getElementById('add-btn');
const todoList           = document.getElementById('todo-list');
const errorMessage       = document.getElementById('error-message');
const filterTabs         = document.querySelectorAll('.filter-tab');
const prevWeekBtn        = document.getElementById('prev-week-btn');
const nextWeekBtn        = document.getElementById('next-week-btn');
const todayBtn           = document.getElementById('today-btn');
const weekDaysEl         = document.getElementById('week-days');
const weekLabelEl        = document.getElementById('week-label');
const selectedDateLabelEl = document.getElementById('selected-date-label');

// ===== Todo 데이터 배열 =====
// 각 항목: { id, text, completed, date }  (date: 'YYYY-MM-DD')
let todos = [];

// 다음 항목에 부여할 고유 ID
let nextId = 1;

// 현재 선택된 상태 필터 ('all' | 'active' | 'completed')
let currentFilter = 'all';

// 현재 선택된 날짜 (Date 객체)
let selectedDate = stripTime(new Date());

// 주간 뷰에 표시 중인 주의 월요일 (Date 객체)
let viewWeekMonday = getMonday(new Date());

// ===== 유틸: Date에서 시각 정보를 제거해 날짜만 남김 =====
function stripTime(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

// ===== 유틸: Date → 'YYYY-MM-DD' 저장/비교용 키 =====
function formatDateKey(date) {
  const yyyy = date.getFullYear();
  const mm   = String(date.getMonth() + 1).padStart(2, '0');
  const dd   = String(date.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

// ===== 유틸: date가 속한 주의 월요일 반환 =====
function getMonday(date) {
  const d   = stripTime(date);
  const day = d.getDay(); // 0=일, 1=월, ..., 6=토
  d.setDate(d.getDate() + (day === 0 ? -6 : 1 - day));
  return d;
}

// ===== 유틸: viewWeekMonday 기준 월~일 7일 Date 배열 반환 =====
function getWeekDays() {
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(viewWeekMonday);
    d.setDate(d.getDate() + i);
    return d;
  });
}

// ===== 유틸: 주 헤더 레이블 ('2026년 6월 1일 - 7일') =====
function formatWeekLabel(days) {
  const first    = days[0];
  const last     = days[6];
  const firstStr = `${first.getMonth() + 1}월 ${first.getDate()}일`;
  const lastStr  = last.getMonth() === first.getMonth()
    ? `${last.getDate()}일`
    : `${last.getMonth() + 1}월 ${last.getDate()}일`;
  return `${first.getFullYear()}년 ${firstStr} - ${lastStr}`;
}

// ===== 유틸: 선택 날짜 레이블 ('6월 3일 화요일') =====
function formatSelectedDateLabel(date) {
  const DAY_FULL = ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일'];
  const m   = date.getMonth() + 1;
  const d   = date.getDate();
  const day = DAY_FULL[date.getDay()];

  const todayKey = formatDateKey(stripTime(new Date()));
  const suffix   = formatDateKey(date) === todayKey ? ' (오늘)' : '';

  return `${m}월 ${d}일 ${day}${suffix}`;
}

// ===== 로컬스토리지 키 =====
const STORAGE_KEY = 'todos-app-data';

// ===== 로컬스토리지에 저장 =====
function saveTodos() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ todos, nextId }));
}

// ===== 로컬스토리지에서 불러오기 =====
function loadTodos() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (!saved) return;
  const { todos: savedTodos, nextId: savedNextId } = JSON.parse(saved);
  todos  = savedTodos;
  nextId = savedNextId;
}

// ===== 유틸: 에러 메시지 토글 =====
function showError(visible) {
  errorMessage.classList.toggle('hidden', !visible);
}

// ===== Todo 추가 =====
function addTodo() {
  const text = todoInput.value.trim();

  if (!text) {
    showError(true);
    todoInput.focus();
    return;
  }

  showError(false);
  todos.push({ id: nextId++, text, completed: false, date: formatDateKey(selectedDate) });
  todoInput.value = '';
  todoInput.focus();

  saveTodos();
  render();
}

// ===== Todo 완료 토글 =====
function toggleComplete(id) {
  const todo = todos.find(t => t.id === id);
  if (todo) todo.completed = !todo.completed;
  saveTodos();
  render();
}

// ===== Todo 삭제 =====
function deleteTodo(id) {
  todos = todos.filter(t => t.id !== id);
  saveTodos();
  render();
}

// ===== Todo 수정 시작: 텍스트 → 인풋 전환 =====
function startEdit(id, currentText) {
  const listItem = todoList.querySelector(`[data-id="${id}"]`);
  const textEl   = listItem.querySelector('.todo-text');
  const editBtn  = listItem.querySelector('.btn-edit');

  const editInput = document.createElement('input');
  editInput.type      = 'text';
  editInput.className = 'edit-input';
  editInput.value     = currentText;
  editInput.maxLength = 100;

  listItem.replaceChild(editInput, textEl);
  editInput.focus();
  editInput.select();

  // 수정 중에는 버튼을 항상 표시
  listItem.querySelector('.item-buttons').style.opacity = '1';

  editBtn.textContent = '저장';
  editBtn.onclick = () => saveEdit(id, editInput);

  editInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') saveEdit(id, editInput);
  });
}

// ===== Todo 수정 저장 =====
function saveEdit(id, editInput) {
  const newText = editInput.value.trim();

  if (!newText) {
    render();
    return;
  }

  const todo = todos.find(t => t.id === id);
  if (todo) todo.text = newText;
  saveTodos();
  render();
}

// ===== 날짜 + 상태 필터를 적용한 Todo 목록 반환 =====
function getFilteredTodos() {
  const byDate = todos.filter(t => t.date === formatDateKey(selectedDate));
  if (currentFilter === 'active')    return byDate.filter(t => !t.completed);
  if (currentFilter === 'completed') return byDate.filter(t => t.completed);
  return byDate;
}

// ===== 빈 상태 메시지 결정 =====
function getEmptyMessage() {
  const byDate = todos.filter(t => t.date === formatDateKey(selectedDate));
  if (byDate.length === 0)              return '이 날은 할 일이 없어요';
  if (currentFilter === 'active')       return '진행 중인 할 일이 없어요';
  if (currentFilter === 'completed')    return '완료된 할 일이 없어요';
  return '이 날은 할 일이 없어요';
}

// ===== 주간 뷰 렌더링 =====
function renderWeekView() {
  const days        = getWeekDays();
  const todayKey    = formatDateKey(stripTime(new Date()));
  const selectedKey = formatDateKey(selectedDate);
  const DAY_NAMES   = ['일', '월', '화', '수', '목', '금', '토'];

  weekLabelEl.textContent = formatWeekLabel(days);
  selectedDateLabelEl.textContent = formatSelectedDateLabel(selectedDate);
  weekDaysEl.innerHTML = '';

  days.forEach(day => {
    const dateKey    = formatDateKey(day);
    const count      = todos.filter(t => t.date === dateKey).length;
    const isToday    = dateKey === todayKey;
    const isSelected = dateKey === selectedKey;
    const dayOfWeek  = day.getDay(); // 0=일, 6=토

    const cell = document.createElement('div');
    cell.className = [
      'day-cell',
      isToday    ? 'today'    : '',
      isSelected ? 'selected' : '',
      // 토/일 색 구분 (선택 상태와 별개로 클래스 부여)
      dayOfWeek === 6 ? 'saturday' : '',
      dayOfWeek === 0 ? 'sunday'   : '',
    ].filter(Boolean).join(' ');

    const nameSpan = document.createElement('span');
    nameSpan.className   = 'day-name';
    nameSpan.textContent = DAY_NAMES[dayOfWeek];

    const numberSpan = document.createElement('span');
    numberSpan.className   = 'day-number';
    numberSpan.textContent = day.getDate();

    const countSpan = document.createElement('span');
    countSpan.className   = 'day-count';
    countSpan.textContent = count > 0 ? count : '';

    cell.appendChild(nameSpan);
    cell.appendChild(numberSpan);
    cell.appendChild(countSpan);

    cell.addEventListener('click', () => {
      selectedDate = stripTime(day);
      render();
    });

    weekDaysEl.appendChild(cell);
  });
}

// ===== Todo 목록 렌더링 =====
function renderTodos() {
  todoList.innerHTML = '';

  const filteredTodos = getFilteredTodos();

  // 빈 상태 표시
  if (filteredTodos.length === 0) {
    const emptyEl = document.createElement('li');
    emptyEl.className = 'empty-state';
    emptyEl.innerHTML = `<span class="empty-state-icon">○</span>${getEmptyMessage()}`;
    todoList.appendChild(emptyEl);
    return;
  }

  filteredTodos.forEach(todo => {
    const li = document.createElement('li');
    li.className = `todo-item${todo.completed ? ' completed' : ''}`;
    li.dataset.id = todo.id;

    const textSpan = document.createElement('span');
    textSpan.className   = 'todo-text';
    textSpan.textContent = todo.text;

    const buttons = document.createElement('div');
    buttons.className = 'item-buttons';

    const completeBtn = document.createElement('button');
    completeBtn.className   = 'btn-complete';
    completeBtn.textContent = todo.completed ? '취소' : '완료';
    completeBtn.onclick     = () => toggleComplete(todo.id);

    const editBtn = document.createElement('button');
    editBtn.className   = 'btn-edit';
    editBtn.textContent = '수정';
    editBtn.onclick     = () => startEdit(todo.id, todo.text);

    const deleteBtn = document.createElement('button');
    deleteBtn.className   = 'btn-delete';
    deleteBtn.textContent = '삭제';
    deleteBtn.onclick     = () => deleteTodo(todo.id);

    buttons.appendChild(completeBtn);
    buttons.appendChild(editBtn);
    buttons.appendChild(deleteBtn);

    li.appendChild(textSpan);
    li.appendChild(buttons);
    todoList.appendChild(li);
  });
}

// ===== 전체 화면 렌더링 =====
function render() {
  renderWeekView();
  renderTodos();
}

// ===== 이벤트 리스너 =====

addBtn.addEventListener('click', addTodo);

todoInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') addTodo();
});

todoInput.addEventListener('input', () => {
  if (todoInput.value.trim()) showError(false);
});

// 상태 필터 탭 클릭
filterTabs.forEach(tab => {
  tab.addEventListener('click', () => {
    filterTabs.forEach(t => t.classList.remove('active'));
    tab.classList.add('active');
    currentFilter = tab.dataset.filter;
    render();
  });
});

// 이전 주로 이동
prevWeekBtn.addEventListener('click', () => {
  viewWeekMonday = new Date(viewWeekMonday);
  viewWeekMonday.setDate(viewWeekMonday.getDate() - 7);
  render();
});

// 다음 주로 이동
nextWeekBtn.addEventListener('click', () => {
  viewWeekMonday = new Date(viewWeekMonday);
  viewWeekMonday.setDate(viewWeekMonday.getDate() + 7);
  render();
});

// 오늘로 이동: selectedDate와 viewWeekMonday를 오늘 기준으로 리셋
todayBtn.addEventListener('click', () => {
  selectedDate   = stripTime(new Date());
  viewWeekMonday = getMonday(new Date());
  render();
});

// ===== 초기화 =====
loadTodos();
render();
