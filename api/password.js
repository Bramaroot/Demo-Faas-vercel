export default function handler(req, res) {
  const start = Date.now(); // Début du chronomètre interne

  // Récupère la longueur demandée dans l'URL (ex: ?length=16), sinon 12 par défaut
  const length = parseInt(req.query.length) || 12;

  if (length < 4 || length > 64) {
    return res.status(400).json({ error: "La longueur doit être entre 4 et 64." });
  }

  const chars = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*()_+";
  let password = "";
  for (let i = 0; i < length; i++) {
    const randomIndex = Math.floor(Math.random() * chars.length);
    password += chars[randomIndex];
  }

  const duration = Date.now() - start;

  // Renvoie la réponse au format JSON
  res.status(200).json({
    fonction: "Générateur de mot de passe ",
    mot_de_passe: password,
    longueur: length,
    temps_execution_interne: `${duration} ms`
  });
}
