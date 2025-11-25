// ==================== GLOBAL STATE ====================
let isRegistering = false;
let currentUser = null;
let currentUserId = null;
let tasks = [];
let currentDate = new Date();
let selectedDate = null;
let editingTaskId = null;
let filters = {
    type: 'all',
    priority: 'all',
    sort: 'default'
};
let shownNotifications = new Set();
let tasksListener = null; // Para el listener de Firestore en tiempo real

// ==================== UTILITY FUNCTIONS ====================
function formatDate(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

function formatDateLong(dateString) {
    const date = new Date(dateString + 'T00:00:00');
    const days = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
    const months = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

    return `${days[date.getDay()]}, ${date.getDate()} de ${months[date.getMonth()]} ${date.getFullYear()}`;
}

function generateId() {
    return Date.now() + Math.random().toString(36).substr(2, 9);
}

// ==================== FIREBASE STORAGE FUNCTIONS ====================
async function saveTasks() {
    if (!currentUserId) return;
    await firebaseStorage.saveTasksForUser(currentUserId, tasks);
}

async function loadTasks() {
    if (!currentUserId) return;
    tasks = await firebaseStorage.loadTasksForUser(currentUserId);
}

function startTasksListener() {
    if (!currentUserId || tasksListener) return;

    tasksListener = firebaseStorage.onTasksChanged(currentUserId, (updatedTasks) => {
        tasks = updatedTasks;
        renderCalendar();
        if (selectedDate) {
            renderTasksForDate(selectedDate);
        }
        updateStatistics();
    });
}

function stopTasksListener() {
    if (tasksListener) {
        tasksListener();
        tasksListener = null;
    }
}

// ==================== AUTHENTICATION ====================
function showLoginScreen() {
    document.getElementById('loginScreen').classList.remove('hidden');
    document.getElementById('registerScreen').classList.add('hidden');
    document.getElementById('recoveryScreen').classList.add('hidden');

    // Limpiar formulario de login
    document.getElementById('loginForm').reset();

    // Resetear botón de login
    const loginBtn = document.querySelector('#loginForm button[type="submit"]');
    if (loginBtn) {
        loginBtn.textContent = 'Iniciar Sesión';
        loginBtn.disabled = false;
    }
}

function showRegisterScreen() {
    document.getElementById('loginScreen').classList.add('hidden');
    document.getElementById('registerScreen').classList.remove('hidden');
    document.getElementById('recoveryScreen').classList.add('hidden');

    // Limpiar formulario de registro
    document.getElementById('registerForm').reset();

    // Resetear botón de registro
    const registerBtn = document.querySelector('#registerForm button[type="submit"]');
    if (registerBtn) {
        registerBtn.textContent = 'Registrarse';
        registerBtn.disabled = false;
    }
}

function showRecoveryScreen() {
    document.getElementById('loginScreen').classList.add('hidden');
    document.getElementById('registerScreen').classList.add('hidden');
    document.getElementById('recoveryScreen').classList.remove('hidden');

    // Limpiar formulario de recuperación
    document.getElementById('recoveryForm').reset();

    // Resetear botón de recuperación
    const recoveryBtn = document.querySelector('#recoveryForm button[type="submit"]');
    if (recoveryBtn) {
        recoveryBtn.textContent = 'Enviar Email de Recuperación';
        recoveryBtn.disabled = false;
    }
}

async function login(event) {
    event.preventDefault();

    const email = document.getElementById('loginEmail').value.trim();
    const password = document.getElementById('loginPassword').value.trim();

    if (!email || !password) {
        showCustomAlert('Por favor, completa todos los campos.', 'error');
        return;
    }

    // Mostrar loading
    const submitBtn = event.target.querySelector('button[type="submit"]');
    const originalText = submitBtn.textContent;
    submitBtn.textContent = 'Iniciando sesión...';
    submitBtn.disabled = true;

    const result = await firebaseAuthAdapter.login(email, password);

    if (result.success) {
        currentUser = result.email;
        currentUserId = result.uid;
        await showMainApp();
    } else {
        showCustomAlert(result.error, 'error');
        submitBtn.textContent = originalText;
        submitBtn.disabled = false;
    }
}



async function register(event) {
    event.preventDefault();

    const email = document.getElementById('registerEmail').value.trim();
    const password = document.getElementById('registerPassword').value.trim();
    const passwordConfirm = document.getElementById('registerPasswordConfirm').value.trim();

    if (!email || !password || !passwordConfirm) {
        showCustomAlert('Por favor, completa todos los campos.', 'error');
        return;
    }

    if (password !== passwordConfirm) {
        showCustomAlert('Las contraseñas no coinciden.', 'error');
        return;
    }

    if (password.length < 6) {
        showCustomAlert('La contraseña debe tener al menos 6 caracteres.', 'error');
        return;
    }

    // Mostrar loading
    const submitBtn = event.target.querySelector('button[type="submit"]');
    const originalText = submitBtn.textContent;
    submitBtn.textContent = 'Registrando...';
    submitBtn.disabled = true;

    // Activar flag de registro
    isRegistering = true;

    const result = await firebaseAuthAdapter.register(email, password);

    if (result.success) {
        // Cerrar sesión inmediatamente después del registro
        await firebaseAuthAdapter.logout();

        // Desactivar flag de registro
        isRegistering = false;

        showCustomAlert('¡Registro exitoso! Ahora puedes iniciar sesión.', 'success');

        // Resetear formulario de registro
        document.getElementById('registerForm').reset();
        submitBtn.textContent = originalText;
        submitBtn.disabled = false;

        // Redirigir al login después de 2 segundos
        setTimeout(() => {
            showLoginScreen();
            // Limpiar todos los campos de login también
            document.getElementById('loginForm').reset();
        }, 2000);
    } else {
        isRegistering = false;
        showCustomAlert(result.error, 'error');
        submitBtn.textContent = originalText;
        submitBtn.disabled = false;
    }
}

async function recoverPassword(event) {
    event.preventDefault();

    const email = document.getElementById('recoveryEmail').value.trim();

    if (!email) {
        showCustomAlert('Por favor, ingresa tu correo electrónico.', 'error');
        return;
    }

    // Mostrar loading
    const submitBtn = event.target.querySelector('button[type="submit"]');
    const originalText = submitBtn.textContent;
    submitBtn.textContent = 'Enviando...';
    submitBtn.disabled = true;

    const result = await firebaseAuthAdapter.recoverPassword(email);

    if (result.success) {
        showCustomAlert(result.message, 'success');
        setTimeout(() => {
            showLoginScreen();
        }, 2500);
    } else {
        showCustomAlert(result.error, 'error');
        submitBtn.textContent = originalText;
        submitBtn.disabled = false;
    }
}

async function signInWithGoogle() {
    const result = await firebaseAuthAdapter.loginWithGoogle();

    if (result.success) {
        currentUser = result.email;
        currentUserId = result.uid;
        await showMainApp();
    } else {
        if (result.error !== 'Ventana de autenticación cerrada.' &&
            result.error !== 'Solicitud cancelada.') {
            showCustomAlert(result.error, 'error');
        }
    }
}



async function logout() {
    const result = await firebaseAuthAdapter.logout();

    if (result.success) {
        stopTasksListener();
        currentUser = null;
        currentUserId = null;
        tasks = [];
        shownNotifications.clear();

        // Resetear TODOS los formularios
        document.getElementById('loginForm').reset();
        document.getElementById('registerForm').reset();
        document.getElementById('recoveryForm').reset();

        // Resetear botones de submit (por si quedaron deshabilitados)
        const loginBtn = document.querySelector('#loginForm button[type="submit"]');
        const registerBtn = document.querySelector('#registerForm button[type="submit"]');


        if (loginBtn) {
            loginBtn.textContent = 'Iniciar Sesión';
            loginBtn.disabled = false;
        }
        if (registerBtn) {
            registerBtn.textContent = 'Registrarse';
            registerBtn.disabled = false;
        }


        document.getElementById('loginScreen').classList.remove('hidden');
        document.getElementById('mainApp').classList.add('hidden');

        showCustomAlert('Sesión cerrada correctamente', 'success');
    }
}

async function showMainApp() {
    document.getElementById('loginScreen').classList.add('hidden');
    document.getElementById('registerScreen').classList.add('hidden');
    document.getElementById('recoveryScreen').classList.add('hidden');
    document.getElementById('mainApp').classList.remove('hidden');

    const displayName = currentUser.split('@')[0];
    document.getElementById('welcomeMessage').textContent = `Bienvenido, ${displayName}`;

    await loadTasks();
    startTasksListener(); // Iniciar listener en tiempo real
    renderCalendar();
    updateStatistics();
    checkUpcomingTasks();

    // Check upcoming tasks every 1 minutes
    setInterval(checkUpcomingTasks, 60000);
}

// ==================== CALENDAR FUNCTIONS ====================
function renderCalendar() {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();

    const monthNames = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
    document.getElementById('currentMonthYear').textContent = `${monthNames[month]} ${year}`;

    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const calendarDays = document.getElementById('calendarDays');
    calendarDays.innerHTML = '';

    for (let i = 0; i < firstDay; i++) {
        const emptyDay = document.createElement('div');
        emptyDay.className = 'calendar-day disabled';
        calendarDays.appendChild(emptyDay);
    }

    const today = new Date();
    const todayStr = formatDate(today);

    for (let day = 1; day <= daysInMonth; day++) {
        const date = new Date(year, month, day);
        const dateStr = formatDate(date);

        const dayElement = document.createElement('div');
        dayElement.className = 'calendar-day';
        dayElement.setAttribute('data-date', dateStr);
        dayElement.onclick = () => selectDate(dateStr);

        if (dateStr === todayStr) {
            dayElement.classList.add('today');
        }

        if (selectedDate && dateStr === selectedDate) {
            dayElement.classList.add('selected');
        }

        const dayNumber = document.createElement('div');
        dayNumber.className = 'calendar-day-number';
        dayNumber.textContent = day;
        dayElement.appendChild(dayNumber);

        const dayTasks = tasks.filter(task => task.fecha === dateStr);
        if (dayTasks.length > 0) {
            const indicators = document.createElement('div');
            indicators.className = 'calendar-indicators';

            const types = new Set(dayTasks.map(task => task.tipo));
            types.forEach(type => {
                const indicator = document.createElement('div');
                indicator.className = `calendar-indicator indicator-${type}`;
                indicators.appendChild(indicator);
            });

            dayElement.appendChild(indicators);
        }

        calendarDays.appendChild(dayElement);
    }
}

function selectDate(dateStr) {
    selectedDate = dateStr;
    renderCalendar();
    renderTasksForDate(dateStr);
}

function previousMonth() {
    currentDate.setMonth(currentDate.getMonth() - 1);
    renderCalendar();
    updateStatistics();
}

function nextMonth() {
    currentDate.setMonth(currentDate.getMonth() + 1);
    renderCalendar();
    updateStatistics();
}

// ==================== FILTER FUNCTIONS ====================
function setTypeFilter(type) {
    filters.type = type;
    document.getElementById('filterType').value = type;

    if (selectedDate) {
        renderTasksForDate(selectedDate);
    }
}

function setPriorityFilter(priority) {
    filters.priority = priority;
    document.getElementById('filterPriority').value = priority;

    if (selectedDate) {
        renderTasksForDate(selectedDate);
    }
}

function setSortFilter(sort) {
    filters.sort = sort;
    document.getElementById('filterSort').value = sort;

    if (selectedDate) {
        renderTasksForDate(selectedDate);
    }
}

function resetFilters() {
    filters.type = 'all';
    filters.priority = 'all';
    filters.sort = 'default';

    document.getElementById('filterType').value = 'all';
    document.getElementById('filterPriority').value = 'all';
    document.getElementById('filterSort').value = 'default';
}

function applyFilters(dayTasks) {
    let filtered = [...dayTasks];

    // Type filter
    if (filters.type !== 'all') {
        filtered = filtered.filter(task => task.tipo === filters.type);
    }

    // Priority filter
    if (filters.priority !== 'all') {
        filtered = filtered.filter(task => task.prioridad === filters.priority);
    }

    return filtered;
}

function sortTasks(tasksToSort) {
    const priorityOrder = { alta: 1, media: 2, baja: 3 };

    // Sort: pending first, then by priority, then by time
    return tasksToSort.sort((a, b) => {
        if (a.completada !== b.completada) {
            return a.completada ? 1 : -1;
        }
        if (a.prioridad !== b.prioridad) {
            return priorityOrder[a.prioridad] - priorityOrder[b.prioridad];
        }
        return a.hora.localeCompare(b.hora);
    });
}

// ==================== TASK FUNCTIONS ====================
function renderTasksForDate(dateStr) {
    document.getElementById('selectedDateTitle').textContent = formatDateLong(dateStr);

    const dayTasks = tasks.filter(task => task.fecha === dateStr);
    const filteredTasks = applyFilters(dayTasks);
    const sortedTasks = sortTasks(filteredTasks);

    const pendingTasks = filteredTasks.filter(task => !task.completada);

    document.getElementById('pendingTasksCount').textContent = `${pendingTasks.length} tareas pendientes`;

    const tasksList = document.getElementById('tasksList');

    if (sortedTasks.length === 0) {
        if (dayTasks.length === 0) {
            tasksList.innerHTML = '<div class="text-center text-gray-500 dark:text-gray-400 py-8">No hay tareas para este día</div>';
        } else {
            tasksList.innerHTML = '<div class="text-center text-gray-500 dark:text-gray-400 py-8">No hay tareas que coincidan con los filtros</div>';
        }
        return;
    }

    tasksList.innerHTML = sortedTasks.map(task => createTaskCard(task)).join('');
}

function createTaskCard(task) {
    const completedClass = task.completada ? 'completada' : '';
    const completedBadge = task.completada ? '<span class="inline-block px-2 py-1 bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300 text-xs font-semibold rounded">✓ Completada</span>' : '';

    const tipoLabels = {
        examen: 'Examen',
        tarea: 'Tarea',
        evento: 'Evento'
    };

    const prioridadLabels = {
        alta: 'Alta',
        media: 'Media',
        baja: 'Baja'
    };

    return `
        <div class="task-card ${task.tipo} ${completedClass}">
            <div class="flex items-start justify-between mb-3">
                <div class="flex items-center gap-2">
                    <input
                        type="checkbox"
                        ${task.completada ? 'checked' : ''}
                        onchange="toggleTaskComplete('${task.id}')"
                        class="w-5 h-5 cursor-pointer"
                    >
                    <div>
                        <h3 class="task-title text-lg font-bold text-gray-800 dark:text-white">${task.titulo}</h3>
                        <div class="flex items-center gap-2 mt-1">
                            <span class="text-sm text-gray-600 dark:text-gray-400">${tipoLabels[task.tipo]}</span>
                            <span class="text-sm text-gray-600 dark:text-gray-400">•</span>
                            <span class="text-sm font-semibold text-gray-700 dark:text-gray-300">${task.hora}</span>
                        </div>
                    </div>
                </div>
                <div class="flex items-center gap-2">
                    <button onclick="editTask('${task.id}')" class="text-blue-600 hover:text-blue-700 dark:text-blue-400 font-semibold text-sm">
                        ✏️ Editar
                    </button>
                    <button onclick="deleteTask('${task.id}')" class="text-red-600 hover:text-red-700 dark:text-red-400 font-semibold text-sm">
                        🗑️ Eliminar
                    </button>
                </div>
            </div>

            <div class="mb-3">
                <span class="priority-badge priority-${task.prioridad}">
                    Prioridad ${prioridadLabels[task.prioridad]}
                </span>
                ${completedBadge}
            </div>

            ${task.descripcion ? `<p class="text-gray-600 dark:text-gray-400 text-sm">${task.descripcion}</p>` : ''}
        </div>
    `;
}

async function toggleTaskComplete(taskId) {
    const task = tasks.find(t => t.id === taskId);
    if (task) {
        task.completada = !task.completada;
        await saveTasks();
        renderTasksForDate(selectedDate);
        updateStatistics();
    }
}

function openAddTaskModal() {
    if (!selectedDate) {
        showCustomAlert('Por favor, selecciona un día en el calendario primero.', 'error');
        return;
    }

    editingTaskId = null;
    document.getElementById('modalTitle').textContent = 'Añadir Nueva Tarea';
    document.getElementById('taskForm').reset();
    document.getElementById('taskId').value = '';
    document.getElementById('taskFecha').value = selectedDate;
    document.getElementById('taskModal').classList.remove('hidden');
}

function editTask(taskId) {
    const task = tasks.find(t => t.id === taskId);
    if (!task) return;

    editingTaskId = taskId;
    document.getElementById('modalTitle').textContent = 'Editar Tarea';
    document.getElementById('taskId').value = task.id;
    document.getElementById('taskTitulo').value = task.titulo;
    document.getElementById('taskTipo').value = task.tipo;
    document.getElementById('taskFecha').value = task.fecha;
    document.getElementById('taskHora').value = task.hora;
    document.getElementById('taskPrioridad').value = task.prioridad;
    document.getElementById('taskDescripcion').value = task.descripcion || '';
    document.getElementById('taskModal').classList.remove('hidden');
}

function deleteTask(taskId) {
    showConfirmDialog('¿Estás seguro de que deseas eliminar esta tarea?', async () => {
        tasks = tasks.filter(t => t.id !== taskId);
        await saveTasks();
        renderTasksForDate(selectedDate);
        renderCalendar();
        updateStatistics();
        showCustomAlert('Tarea eliminada exitosamente', 'success');
    });
}

function closeTaskModal() {
    document.getElementById('taskModal').classList.add('hidden');
    document.getElementById('taskForm').reset();
    editingTaskId = null;
}

async function saveTask(event) {
    event.preventDefault();

    const taskData = {
        id: editingTaskId || generateId(),
        titulo: document.getElementById('taskTitulo').value.trim(),
        tipo: document.getElementById('taskTipo').value,
        fecha: document.getElementById('taskFecha').value,
        hora: document.getElementById('taskHora').value,
        prioridad: document.getElementById('taskPrioridad').value,
        descripcion: document.getElementById('taskDescripcion').value.trim(),
        completada: false
    };

    if (editingTaskId) {
        const taskIndex = tasks.findIndex(t => t.id === editingTaskId);
        if (taskIndex !== -1) {
            taskData.completada = tasks[taskIndex].completada;
            tasks[taskIndex] = taskData;
        }
    } else {
        tasks.push(taskData);
    }

    await saveTasks();
    closeTaskModal();

    selectedDate = taskData.fecha;
    renderCalendar();
    renderTasksForDate(taskData.fecha);
    updateStatistics();

    showCustomAlert(editingTaskId ? 'Tarea actualizada exitosamente' : 'Tarea creada exitosamente', 'success');
}

// ==================== STATISTICS ====================
function updateStatistics() {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();

    const monthTasks = tasks.filter(task => {
        const taskDate = new Date(task.fecha + 'T00:00:00');
        return taskDate.getFullYear() === year && taskDate.getMonth() === month;
    });

    document.getElementById('totalTasksCount').textContent = monthTasks.length;

    const examenes = monthTasks.filter(t => t.tipo === 'examen').length;
    const tareas = monthTasks.filter(t => t.tipo === 'tarea').length;
    const eventos = monthTasks.filter(t => t.tipo === 'evento').length;

    document.getElementById('examenesCount').textContent = examenes;
    document.getElementById('tareasCount').textContent = tareas;
    document.getElementById('eventosCount').textContent = eventos;

    const completadas = monthTasks.filter(t => t.completada).length;
    const pendientes = monthTasks.length - completadas;

    document.getElementById('completadasCount').textContent = completadas;
    document.getElementById('pendientesCount').textContent = pendientes;

    const alta = monthTasks.filter(t => t.prioridad === 'alta').length;
    const media = monthTasks.filter(t => t.prioridad === 'media').length;
    const baja = monthTasks.filter(t => t.prioridad === 'baja').length;

    document.getElementById('prioridadAltaCount').textContent = alta;
    document.getElementById('prioridadMediaCount').textContent = media;
    document.getElementById('prioridadBajaCount').textContent = baja;
}

// ==================== NOTIFICATIONS ====================
function checkUpcomingTasks() {
    const now = new Date();

    tasks.forEach(task => {
        if (task.completada) return; // Ignorar completadas

        const taskDateTime = new Date(task.fecha + 'T' + task.hora);
        const timeUntilTask = taskDateTime - now;

        // Calcular 24 horas en milisegundos
        const twentyFourHours = 24 * 60 * 60 * 1000;

        // Margen de 5 minutos (300000 ms) para capturar la notificación
        const margin = 5 * 60 * 1000;

        // Mostrar notificación si faltan exactamente 24 horas (± margen)
        const shouldNotify = (
            timeUntilTask <= twentyFourHours &&
            timeUntilTask > (twentyFourHours - margin) &&
            taskDateTime > now
        );

        const notificationKey = `${task.id}_${task.fecha}_${task.hora}`;

        if (shouldNotify && !shownNotifications.has(notificationKey)) {
            showNotification(task);
            shownNotifications.add(notificationKey);
        }
    });
}

function showNotification(task) {
    const container = document.getElementById('notificationContainer');

    const notification = document.createElement('div');
    notification.className = `notification ${task.tipo}`;

    const tipoLabels = {
        examen: '📝 Examen',
        tarea: '📚 Tarea',
        evento: '📅 Evento'
    };

    const tipoIcons = {
        examen: '📝',
        tarea: '📚',
        evento: '📅'
    };

    const taskDateTime = new Date(task.fecha + 'T' + task.hora);
    const now = new Date();
    const hoursUntil = Math.round((taskDateTime - now) / (1000 * 60 * 60));

    let timeText = '';
    if (hoursUntil < 1) {
        const minutesUntil = Math.round((taskDateTime - now) / (1000 * 60));
        timeText = `en ${minutesUntil} minutos`;
    } else if (hoursUntil === 1) {
        timeText = 'en 1 hora';
    } else {
        timeText = `en ${hoursUntil} horas`;
    }

    notification.innerHTML = `
        <div class="flex items-start justify-between">
            <div class="flex-1">
                <div class="flex items-center gap-2 mb-1">
                    <span class="text-lg">${tipoIcons[task.tipo]}</span>
                    <span class="font-bold text-gray-800 dark:text-white">${tipoLabels[task.tipo]}</span>
                </div>
                <h4 class="font-bold text-gray-900 dark:text-white mb-1">${task.titulo}</h4>
                <p class="text-sm text-gray-600 dark:text-gray-400">
                    ${formatDateLong(task.fecha)} - ${task.hora}
                </p>
                <p class="text-sm font-semibold text-orange-600 dark:text-orange-400 mt-1">
                    ⏰ Vence ${timeText}
                </p>
            </div>
            <button onclick="closeNotification(this)" class="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 ml-2">
                ✕
            </button>
        </div>
    `;

    notification.onclick = (e) => {
        if (e.target.tagName !== 'BUTTON') {
            selectDate(task.fecha);
            closeNotification(notification.querySelector('button'));
        }
    };

    container.appendChild(notification);

    // Auto-remove after 10 seconds
    setTimeout(() => {
        if (notification.parentElement) {
            closeNotification(notification.querySelector('button'));
        }
    }, 10000);
}

function closeNotification(button) {
    const notification = button.closest('.notification');
    notification.classList.add('notification-exit');
    setTimeout(() => {
        if (notification.parentElement) {
            notification.parentElement.removeChild(notification);
        }
    }, 300);
}

// ==================== CUSTOM DIALOGS ====================
function showConfirmDialog(message, onConfirm) {
    const modal = document.createElement('div');
    modal.className = 'modal-overlay';
    modal.innerHTML = `
        <div class="confirm-dialog">
            <h3 class="text-xl font-bold text-gray-800 dark:text-white mb-4">Confirmar acción</h3>
            <p class="text-gray-700 dark:text-gray-300 mb-6">${message}</p>
            <div class="flex gap-3">
                <button class="btn btn-danger flex-1 py-2" id="confirmBtn">Confirmar</button>
                <button class="btn btn-secondary flex-1 py-2" id="cancelBtn">Cancelar</button>
            </div>
        </div>
    `;
    document.body.appendChild(modal);

    modal.querySelector('#confirmBtn').onclick = () => {
        onConfirm();
        document.body.removeChild(modal);
    };

    modal.querySelector('#cancelBtn').onclick = () => {
        document.body.removeChild(modal);
    };

    modal.onclick = (e) => {
        if (e.target === modal) {
            document.body.removeChild(modal);
        }
    };
}

function showCustomAlert(message, type = 'info') {
    const modal = document.createElement('div');
    modal.className = 'modal-overlay';
    const bgColor = type === 'success' ? 'bg-green-50 dark:bg-green-900' : type === 'error' ? 'bg-red-50 dark:bg-red-900' : 'bg-blue-50 dark:bg-blue-900';
    const textColor = type === 'success' ? 'text-green-800 dark:text-green-200' : type === 'error' ? 'text-red-800 dark:text-red-200' : 'text-blue-800 dark:text-blue-200';

    modal.innerHTML = `
        <div class="confirm-dialog ${bgColor}">
            <p class="${textColor} mb-4 text-center text-lg">${message}</p>
            <button class="btn btn-primary w-full py-2" id="okBtn">OK</button>
        </div>
    `;
    document.body.appendChild(modal);

    const closeModal = () => {
        document.body.removeChild(modal);
    };

    modal.querySelector('#okBtn').onclick = closeModal;
    modal.onclick = (e) => {
        if (e.target === modal) closeModal();
    };

    setTimeout(closeModal, 2000);
}

// ==================== DARK MODE SUPPORT ====================
if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
    document.documentElement.classList.add('dark');
}
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', event => {
    if (event.matches) {
        document.documentElement.classList.add('dark');
    } else {
        document.documentElement.classList.remove('dark');
    }
});

// ==================== FIREBASE AUTH STATE OBSERVER ====================
// ==================== FIREBASE AUTH STATE OBSERVER ====================
firebaseAuthAdapter.onAuthStateChanged((user) => {
    if (user) {
        console.log('👤 Usuario autenticado:', user.email);
        // Si el usuario ya está logueado pero la UI no está visible
        // Y NO estamos en proceso de registro
        if (document.getElementById('mainApp').classList.contains('hidden') && !isRegistering) {
            currentUser = user.email;
            currentUserId = user.uid;
            showMainApp();
        }
    } else {
        console.log('👤 No hay usuario autenticado');
        // Si estábamos en la app y se cerró sesión
        if (!document.getElementById('mainApp').classList.contains('hidden')) {
            stopTasksListener();
            currentUser = null;
            currentUserId = null;
            tasks = [];
            document.getElementById('loginScreen').classList.remove('hidden');
            document.getElementById('mainApp').classList.add('hidden');

            // Limpiar todos los formularios
            document.getElementById('loginForm').reset();
            document.getElementById('registerForm').reset();
            document.getElementById('recoveryForm').reset();
        }
    }
});

// ==================== EVENT LISTENERS ====================
document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('loginForm').addEventListener('submit', login);
    document.getElementById('registerForm').addEventListener('submit', register);
    document.getElementById('recoveryForm').addEventListener('submit', recoverPassword);
    document.getElementById('taskForm').addEventListener('submit', saveTask);

    document.getElementById('taskModal').addEventListener('click', (e) => {
        if (e.target === document.getElementById('taskModal')) {
            closeTaskModal();
        }
    });

    // No necesitamos cargar sesión manualmente, Firebase Auth se encarga
    console.log('✅ Event listeners registrados');
});