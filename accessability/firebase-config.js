// firebase-config.js
const firebaseConfig = {
  apiKey: "AIzaSyDulI6_qMGtk_-xRBRVO2h1aAsr_zLbnVE",
  authDomain: "accessability-690d3.firebaseapp.com",
  projectId: "accessability-690d3",
  storageBucket: "accessability-690d3.firebasestorage.app",
  messagingSenderId: "447937847789",
  appId: "1:447937847789:web:4f36924897a8a3acb387e4",
  measurementId: "G-R6EG05516X"
};

// Initialize Firebase
const app = firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const db = firebase.firestore();

console.log("Firebase initialized successfully");