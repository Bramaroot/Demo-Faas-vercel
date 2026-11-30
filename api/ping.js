export default async function handler(req, res) {
  const start = Date.now();

  // Récupère l'URL à tester (ex: ?url=https://google.com), sinon google par défaut
  const targetUrl = req.query.url || "https://google.com";

  try {
    // La fonction Vercel interroge le site externe
    const response = await fetch(targetUrl, { method: "HEAD" });
    const duration = Date.now() - start;

    res.status(200).json({
      fonction: "Vérificateur de disponibilité (Requête réseau)",
      site_teste: targetUrl,
      statut: response.ok ? "EN LIGNE " : "PROBLÈME ",
      code_http: response.status,
      temps_reponse: `${duration} ms`
    });
  } catch (error) {
    const duration = Date.now() - start;
    res.status(500).json({
      fonction: "Vérificateur de disponibilité",
      site_teste: targetUrl,
      statut: "HORS LIGNE ou URL INVALIDE ",
      temps_reponse: `${duration} ms`
    });
  }
}
