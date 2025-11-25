// ==================== FIREBASE AUTHENTICATION ADAPTER ====================

const firebaseAuthAdapter = {
    /**
     * Registrar nuevo usuario con email y contraseña
     */
    async register(email, password) {
        try {
            const userCredential = await auth.createUserWithEmailAndPassword(email, password);
            console.log('✅ Usuario registrado:', userCredential.user.email);
            return {
                success: true,
                user: userCredential.user,
                email: userCredential.user.email,
                uid: userCredential.user.uid
            };
        } catch (error) {
            console.error('❌ Error al registrar:', error);
            return {
                success: false,
                error: this.getErrorMessage(error.code)
            };
        }
    },

    /**
     * Iniciar sesión con email y contraseña
     */
    async login(email, password) {
        try {
            const userCredential = await auth.signInWithEmailAndPassword(email, password);
            console.log('✅ Usuario autenticado:', userCredential.user.email);
            return {
                success: true,
                user: userCredential.user,
                email: userCredential.user.email,
                uid: userCredential.user.uid
            };
        } catch (error) {
            console.error('❌ Error al iniciar sesión:', error);
            return {
                success: false,
                error: this.getErrorMessage(error.code)
            };
        }
    },

    /**
     * Iniciar sesión con Google
     */
    async loginWithGoogle() {
        try {
            const result = await auth.signInWithPopup(googleProvider);
            console.log('✅ Usuario autenticado con Google:', result.user.email);
            return {
                success: true,
                user: result.user,
                email: result.user.email,
                uid: result.user.uid,
                displayName: result.user.displayName,
                photoURL: result.user.photoURL
            };
        } catch (error) {
            console.error('❌ Error al iniciar sesión con Google:', error);
            return {
                success: false,
                error: this.getErrorMessage(error.code)
            };
        }
    },

    /**
     * Cerrar sesión
     */
    async logout() {
        try {
            await auth.signOut();
            console.log('✅ Sesión cerrada');
            return { success: true };
        } catch (error) {
            console.error('❌ Error al cerrar sesión:', error);
            return {
                success: false,
                error: error.message
            };
        }
    },

    /**
     * Recuperar contraseña (enviar email de recuperación)
     */
    async recoverPassword(email) {
        try {
            await auth.sendPasswordResetEmail(email);
            console.log('✅ Email de recuperación enviado a:', email);
            return {
                success: true,
                message: 'Se ha enviado un correo de recuperación. Por favor, revisa tu bandeja de entrada.'
            };
        } catch (error) {
            console.error('❌ Error al recuperar contraseña:', error);
            return {
                success: false,
                error: this.getErrorMessage(error.code)
            };
        }
    },

    /**
     * Obtener usuario actual
     */
    getCurrentUser() {
        return auth.currentUser;
    },

    /**
     * Observador de cambios en la autenticación
     */
    onAuthStateChanged(callback) {
        return auth.onAuthStateChanged(callback);
    },

    /**
     * Traducir códigos de error de Firebase a mensajes en español
     */
    getErrorMessage(errorCode) {
        const errorMessages = {
            // Errores de registro
            'auth/email-already-in-use': 'Este correo ya está registrado. Intenta iniciar sesión.',
            'auth/invalid-email': 'El correo electrónico no es válido.',
            'auth/operation-not-allowed': 'Operación no permitida.',
            'auth/weak-password': 'La contraseña debe tener al menos 6 caracteres.',

            // Errores de inicio de sesión
            'auth/user-disabled': 'Esta cuenta ha sido deshabilitada.',
            'auth/user-not-found': 'No existe una cuenta con este correo.',
            'auth/wrong-password': 'Contraseña incorrecta.',
            'auth/invalid-credential': 'Credenciales incorrectas. Verifica tu correo y contraseña.',
            'auth/invalid-login-credentials': 'Correo o contraseña incorrectos.',
            'auth/account-exists-with-different-credential': 'Ya existe una cuenta con este correo usando otro método de inicio de sesión.',

            // Errores de red
            'auth/network-request-failed': 'Error de conexión. Verifica tu internet.',

            // Errores de recuperación de contraseña
            'auth/missing-email': 'Debes proporcionar un correo electrónico.',
            'auth/invalid-action-code': 'El código de recuperación es inválido o ha expirado.',
            'auth/expired-action-code': 'El código de recuperación ha expirado.'
        };
        return errorMessages[errorCode] || 'Error desconocido. Intenta nuevamente.';
    }
};

// ==================== FIREBASE STORAGE ADAPTER (FIRESTORE) ====================

const firebaseStorage = {
    /**
     * Guardar tareas de un usuario en Firestore
     */
    async saveTasksForUser(userId, tasks) {
        try {
            const batch = db.batch();

            // Primero eliminar todas las tareas existentes del usuario
            const existingTasks = await db.collection('tasks')
                .where('userId', '==', userId)
                .get();

            existingTasks.forEach(doc => {
                batch.delete(doc.ref);
            });

            // Agregar las nuevas tareas
            tasks.forEach(task => {
                const docRef = db.collection('tasks').doc(task.id);
                batch.set(docRef, {
                    ...task,
                    userId: userId,
                    updatedAt: firebase.firestore.FieldValue.serverTimestamp()
                });
            });

            await batch.commit();
            console.log(`✅ ${tasks.length} tareas guardadas para usuario ${userId}`);
            return { success: true };
        } catch (error) {
            console.error('❌ Error al guardar tareas:', error);
            return {
                success: false,
                error: error.message
            };
        }
    },

    /**
     * Cargar tareas de un usuario desde Firestore
     */
    async loadTasksForUser(userId) {
        try {
            const snapshot = await db.collection('tasks')
                .where('userId', '==', userId)
                .get();

            const tasks = [];
            snapshot.forEach(doc => {
                const data = doc.data();
                // Eliminar campos de Firebase que no necesitamos
                delete data.userId;
                delete data.updatedAt;
                tasks.push(data);
            });

            console.log(`✅ ${tasks.length} tareas cargadas para usuario ${userId}`);
            return tasks;
        } catch (error) {
            console.error('❌ Error al cargar tareas:', error);
            return [];
        }
    },

    /**
     * Agregar una tarea individual
     */
    async addTask(userId, task) {
        try {
            await db.collection('tasks').doc(task.id).set({
                ...task,
                userId: userId,
                updatedAt: firebase.firestore.FieldValue.serverTimestamp()
            });
            console.log('✅ Tarea agregada:', task.titulo);
            return { success: true };
        } catch (error) {
            console.error('❌ Error al agregar tarea:', error);
            return {
                success: false,
                error: error.message
            };
        }
    },

    /**
     * Actualizar una tarea individual
     */
    async updateTask(userId, task) {
        try {
            await db.collection('tasks').doc(task.id).update({
                ...task,
                userId: userId,
                updatedAt: firebase.firestore.FieldValue.serverTimestamp()
            });
            console.log('✅ Tarea actualizada:', task.titulo);
            return { success: true };
        } catch (error) {
            console.error('❌ Error al actualizar tarea:', error);
            return {
                success: false,
                error: error.message
            };
        }
    },

    /**
     * Eliminar una tarea individual
     */
    async deleteTask(taskId) {
        try {
            await db.collection('tasks').doc(taskId).delete();
            console.log('✅ Tarea eliminada:', taskId);
            return { success: true };
        } catch (error) {
            console.error('❌ Error al eliminar tarea:', error);
            return {
                success: false,
                error: error.message
            };
        }
    },

    /**
     * Escuchar cambios en tiempo real de las tareas de un usuario
     */
    onTasksChanged(userId, callback) {
        return db.collection('tasks')
            .where('userId', '==', userId)
            .onSnapshot(snapshot => {
                const tasks = [];
                snapshot.forEach(doc => {
                    const data = doc.data();
                    delete data.userId;
                    delete data.updatedAt;
                    tasks.push(data);
                });
                callback(tasks);
            }, error => {
                console.error('❌ Error al escuchar cambios:', error);
            });
    }
};
