// ==================== FIREBASE CONFIGURATION ====================
// Este archivo inicializa Firebase y exporta las instancias necesarias

// Configuración de Firebase
const firebaseConfig = {
    apiKey: "AIzaSyCKQQumg5PO8RNVxEvopp4YUviuYazkTN8",
    authDomain: "calendario-academico-c898e.firebaseapp.com",
    projectId: "calendario-academico-c898e",
    storageBucket: "calendario-academico-c898e.firebasestorage.app",
    messagingSenderId: "1056816764572",
    appId: "1:1056816764572:web:15f500f43073b4b5857f59",
    measurementId: "G-63X7JN06L0"
};

// Inicializar Firebase
const app = firebase.initializeApp(firebaseConfig);

// Inicializar servicios
const auth = firebase.auth();
const db = firebase.firestore();

// Configurar el proveedor de Google
const googleProvider = new firebase.auth.GoogleAuthProvider();
googleProvider.setCustomParameters({
    prompt: 'select_account'
});