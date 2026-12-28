import { initializeApp } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithRedirect,
  getRedirectResult,
  onAuthStateChanged,
  signOut,
  setPersistence,
  browserLocalPersistence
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

function showError(error) {
  const code = error?.code || "";
  if (code === "auth/unauthorized-domain") {
    status.textContent = "Domaine à autoriser dans Firebase";
  } else if (code === "auth/operation-not-allowed") {
    status.textContent = "Google Auth à activer dans Firebase";
  } else {
    status.textContent = "Connexion impossible";
  }
  console.error("[WHAT IF LAB / ANGUS AUTH]", code, error?.message || error);
}

if (panel && status && button) {
  button.addEventListener("click", async () => {
    button.disabled = true;
    try {
      if (auth.currentUser) {
        await signOut(auth);
      } else {
        await setPersistence(auth, browserLocalPersistence);
        await signInWithRedirect(auth, provider);
      }
    } catch (error) {
      showError(error);
      button.disabled = false;
    }
  });

  getRedirectResult(auth).catch(showError);

  onAuthStateChanged(auth, user => {
    panel.classList.toggle("is-connected", Boolean(user));
    if (user) {
      status.textContent = "ANGUS connecté · " + (user.displayName || user.email || "Compte Google");
      button.textContent = "Déconnecter";
    } else {
      status.textContent = "ANGUS non connecté";
      button.textContent = "Connecter ANGUS";
      button.disabled = false;
    }
  });
}
