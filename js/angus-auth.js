import { initializeApp } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";

const firebaseConfig = {
  apiKey: "AIzaSyCw9b8zJDMFIC417IpTF_8YYXUFo3Xlj58",
  authDomain: "angus-55e6d.firebaseapp.com",
  projectId: "angus-55e6d",
  storageBucket: "angus-55e6d.firebasestorage.app",
  messagingSenderId: "923670721604",
  appId: "1:923670721604:web:c2171502c347a86d6eb811"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const provider = new GoogleAuthProvider();
provider.setCustomParameters({ prompt: "select_account" });

const panel = document.querySelector("#angus-auth");
const status = document.querySelector("#angus-auth-status");
const button = document.querySelector("#angus-auth-button");
let lastAuthError = null;
let resolveAuthReady;
const authReady = new Promise(resolve => { resolveAuthReady = resolve; });

window.ANGUS_AUTH = {
  waitUntilReady: () => authReady,
  getIdToken: async () => {
    await authReady;
    return auth.currentUser ? auth.currentUser.getIdToken() : null;
  },
  getUser: () => auth.currentUser
};

function showError(error) {
  const code = error?.code || "unknown";
  const messages = {
    "auth/unauthorized-domain": "Domaine à autoriser dans Firebase",
    "auth/operation-not-allowed": "Google Auth à activer dans Firebase",
    "auth/web-storage-unsupported": "Stockage du navigateur indisponible",
    "auth/network-request-failed": "Erreur réseau pendant la connexion",
    "auth/redirect-cancelled-by-user": "Connexion Google interrompue",
    "auth/popup-closed-by-user": "Fenêtre Google fermée avant la fin de la connexion",
    "auth/popup-blocked": "Safari a bloqué la fenêtre Google. Autorise les fenêtres surgissantes puis réessaie",
    "auth/cancelled-popup-request": "Une autre fenêtre de connexion est déjà ouverte"
  };
  lastAuthError = messages[code] || "Erreur de connexion (" + code + ")";
  if (status) status.textContent = lastAuthError;
  if (button) {
    button.textContent = "Réessayer";
    button.disabled = false;
  }
  console.error("[WHAT IF LAB / ANGUS AUTH]", code, error?.message || error);
}

function renderAuth(user) {
  if (!panel || !status || !button) return;
  panel.classList.toggle("is-connected", Boolean(user));
  if (user) {
    lastAuthError = null;
    status.textContent = "ANGUS connecté · " + (user.displayName || user.email || "Compte Google");
    button.textContent = "Déconnecter";
    button.disabled = false;
  } else if (!lastAuthError) {
    status.textContent = "ANGUS non connecté";
    button.textContent = "Connecter ANGUS";
    button.disabled = false;
  }
}

if (panel && status && button) {
  button.disabled = true;
  status.textContent = "Vérification de la connexion…";

  button.addEventListener("click", async () => {
    button.disabled = true;
    try {
      if (auth.currentUser) {
        await signOut(auth);
        lastAuthError = null;
      } else {
        const result = await signInWithPopup(auth, provider);
        renderAuth(result.user);
      }
    } catch (error) {
      showError(error);
    }
  });

  renderAuth(auth.currentUser);
  onAuthStateChanged(auth, user => {
    renderAuth(user);
    resolveAuthReady(user);
  }, error => {
    resolveAuthReady(null);
    showError(error);
  });
}
