import { randomInt, randomBytes, randomUUID, pbkdf2Sync } from "crypto";

// ---------------------------------------------------------------
// État global de l'instance (P4)
// Ce code s'exécute UNE SEULE FOIS, au démarrage de l'instance (cold start).
// Tant que l'instance reste "chaude", ces valeurs sont conservées entre
// les appels. Après une mise en veille, une nouvelle instance repart de zéro :
// c'est la preuve qu'une fonction FaaS ne doit pas compter sur son état mémoire.
// ---------------------------------------------------------------
const INSTANCE_ID = randomUUID().slice(0, 8);
const INSTANCE_DEMARREE_A = new Date().toISOString();
let compteurInvocations = 0;

const CHARS =
  "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*()_+";

function infosInstance() {
  return {
    id: INSTANCE_ID,
    demarree_a: INSTANCE_DEMARREE_A,
    invocations_sur_cette_instance: compteurInvocations,
    // 1er appel traité par cette instance => elle vient d'être créée (cold start)
    demarrage: compteurInvocations === 1 ? "Cold" : "Hot",
  };
}

export default function handler(req, res) {
  compteurInvocations++;
  const t0 = performance.now(); // P2 : chronomètre haute précision
  res.setHeader("Cache-Control", "no-store");

  // --- Validation des paramètres ---
  const length = req.query.length === undefined ? 16 : Number(req.query.length);
  const iterations =
    req.query.iterations === undefined ? 100000 : Number(req.query.iterations);

  if (!Number.isInteger(length) || length < 4 || length > 64) {
    return res.status(400).json({
      fonction: "Générateur de mot de passe (CPU)",
      erreur: "La longueur doit être un entier entre 4 et 64.",
      temps_execution_ms: +(performance.now() - t0).toFixed(2),
      instance: infosInstance(),
    });
  }
  if (!Number.isInteger(iterations) || iterations < 1000 || iterations > 600000) {
    return res.status(400).json({
      fonction: "Générateur de mot de passe (CPU)",
      erreur: "Le nombre d'itérations doit être un entier entre 1 000 et 600 000.",
      temps_execution_ms: +(performance.now() - t0).toFixed(2),
      instance: infosInstance(),
    });
  }

  // --- Étape 1 : génération cryptographiquement sûre (P1) ---
  // crypto.randomInt() utilise le générateur aléatoire sécurisé du système,
  // contrairement à Math.random() qui est prévisible.
  let password = "";
  for (let i = 0; i < length; i++) {
    password += CHARS[randomInt(CHARS.length)];
  }
  const t1 = performance.now();

  // --- Étape 2 : hachage PBKDF2 (P3) ---
  // PBKDF2 (Password-Based Key Derivation Function 2, RFC 8018) est la méthode
  // standard pour stocker un mot de passe : on ne garde jamais le mot de passe
  // en clair, seulement son empreinte. Il applique SHA-256 des milliers de fois
  // au mot de passe combiné à un sel aléatoire :
  //  - la lenteur volontaire rend une attaque par force brute très coûteuse ;
  //  - le sel empêche que deux mots de passe identiques aient la même empreinte.
  // Rôle dans la démo : générer 16 caractères prend < 1 ms, trop peu pour
  // observer un profil CPU-bound. PBKDF2 fournit une charge de calcul réaliste
  // et réglable : plus d'itérations => plus de CPU actif dans les logs Vercel.
  const salt = randomBytes(16);
  const hash = pbkdf2Sync(password, salt, iterations, 32, "sha256").toString("hex");
  const t2 = performance.now();

  res.status(200).json({
    fonction: "Générateur de mot de passe (CPU)",
    mot_de_passe: password,
    longueur: length,
    hachage: {
      algorithme: "PBKDF2-SHA256",
      role: "Empreinte du mot de passe, telle qu'un site la stockerait à la place du mot de passe en clair. Calcul volontairement lent pour résister à la force brute.",
      iterations: iterations,
      sel: salt.toString("hex"),
      empreinte: hash,
    },
    detail_temps_ms: {
      generation: +(t1 - t0).toFixed(2),
      hachage: +(t2 - t1).toFixed(2),
    },
    temps_execution_ms: +(t2 - t0).toFixed(2),
    instance: infosInstance(),
  });
}