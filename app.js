let controleurActif = null;
let numeroHistorique = 0;

function appelerPassword() {
  const len = document.getElementById('passLen').value;
  const it = document.getElementById('iterations').value;
  callApi('/api/password', `/api/password?length=${encodeURIComponent(len)}&iterations=${encodeURIComponent(it)}`);
}

function appelerPing() {
  const url = document.getElementById('siteUrl').value;
  callApi('/api/ping', '/api/ping?url=' + encodeURIComponent(url));
}

function badge(el, texte, type) {
  if (!el) return;
  el.textContent = '';
  const span = document.createElement('span');
  span.className = 'badge ' + type;
  span.textContent = texte;
  el.appendChild(span);
}

function setMetrique(id, texte) {
  const el = document.getElementById(id);
  if (el) el.textContent = texte;
}

async function copierValeur(id, btn) {
  const el = document.getElementById(id);
  const texte = el ? el.textContent : '';
  if (!texte || !navigator.clipboard) return;
  try {
    await navigator.clipboard.writeText(texte);
    const original = btn.textContent;
    btn.textContent = 'Copié';
    setTimeout(() => { btn.textContent = original; }, 1200);
  } catch { /* ignore si le presse-papier est indisponible */ }
}

// Retire les informations redondantes ou secondaires de la console
function formaterConsole(data) {
  if (!data || typeof data !== 'object' || data.erreur) return data;
  const { fonction, temps_execution_ms, detail_temps_ms, instance, ...reste } = data;
  if (reste.hachage && typeof reste.hachage === 'object') {
    const { role, ...hachageEpure } = reste.hachage;
    reste.hachage = hachageEpure;
  }
  return reste;
}

function afficherConsoleJson(container, data) {
  const lignes = JSON.stringify(data, null, 2).split('\n');
  const fragment = document.createDocumentFragment();
  for (const ligne of lignes) {
    const span = document.createElement('span');
    span.className = 'console-line';
    span.textContent = ligne;
    fragment.appendChild(span);
  }
  container.replaceChildren(fragment);
}

function reinitialiserResultat() {
  ['mCode', 'mLatence', 'mServeur', 'mDemarrage'].forEach(id => setMetrique(id, '-'));
  document.getElementById('passwordOutput').hidden = true;
  document.getElementById('outPassword').textContent = '';
  document.getElementById('outHash').textContent = '';
  document.getElementById('consoleLoading').hidden = true;
  const resultBox = document.getElementById('result');
  resultBox.hidden = false;
  resultBox.className = 'attente';
  resultBox.textContent = 'Cliquez sur un bouton pour réveiller une fonction.';
}

function activerOnglet(onglet) {
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.setAttribute('aria-selected', btn.id === 'tab-' + onglet ? 'true' : 'false');
  });
  document.querySelectorAll('.tab-panel').forEach(panel => {
    panel.hidden = panel.id !== 'panel-' + onglet;
  });

  if (controleurActif) {
    controleurActif.abort();
    controleurActif = null;
    document.querySelectorAll('button.run').forEach(b => b.disabled = false);
  }
  reinitialiserResultat();
}

// Appel d'une fonction avec gestion des erreurs et mesure de la latence côté navigateur
async function callApi(nom, endpoint) {
  if (controleurActif) controleurActif.abort();
  const controleur = new AbortController();
  controleurActif = controleur;

  const resultBox = document.getElementById('result');
  const consoleLoading = document.getElementById('consoleLoading');
  const passwordOutput = document.getElementById('passwordOutput');
  const boutons = document.querySelectorAll('button.run');
  boutons.forEach(b => b.disabled = true);

  ['mCode', 'mLatence', 'mServeur', 'mDemarrage'].forEach(id => setMetrique(id, '…'));
  passwordOutput.hidden = true;
  document.getElementById('outPassword').textContent = '';
  document.getElementById('outHash').textContent = '';
  consoleLoading.hidden = false;
  resultBox.hidden = true;
  resultBox.className = 'attente';

  const t0 = performance.now();
  let code = null;
  let data;

  try {
    const res = await fetch(endpoint, { cache: 'no-store', signal: controleur.signal });
    code = res.status;
    const texte = await res.text();
    try {
      data = JSON.parse(texte);
    } catch {
      data = { erreur: "La fonction n'a pas renvoyé de JSON valide.", contenu: texte.slice(0, 300) };
    }
  } catch (e) {
    if (e.name === 'AbortError') return;
    data = { erreur: 'Impossible de joindre la fonction (connexion coupée ?).', detail: e.message };
  } finally {
    if (controleurActif === controleur) controleurActif = null;
  }

  const latence = performance.now() - t0;
  const serveur = typeof data.temps_execution_ms === 'number' ? data.temps_execution_ms : null;
  const succes = code !== null && code >= 200 && code < 300;
  const inst = data.instance;

  badge(document.getElementById('mCode'), code ?? 'aucune', succes ? 'ok' : 'ko');
  setMetrique('mLatence', latence.toFixed(0) + ' ms');
  setMetrique('mServeur', serveur !== null ? serveur + ' ms' : '-');
  if (inst) badge(document.getElementById('mDemarrage'), inst.demarrage, inst.demarrage === 'Cold' ? 'cold' : 'hot');
  else setMetrique('mDemarrage', '-');

  if (succes && data.mot_de_passe && data.hachage && data.hachage.empreinte) {
    document.getElementById('outPassword').textContent = data.mot_de_passe;
    document.getElementById('outHash').textContent = data.hachage.empreinte;
    document.getElementById('outAlgo').textContent = data.hachage.algorithme || 'PBKDF2-SHA256';
    passwordOutput.hidden = false;
  }

  consoleLoading.hidden = true;
  resultBox.hidden = false;
  const formatted = formaterConsole(data);
  if (succes) afficherConsoleJson(resultBox, formatted);
  else resultBox.textContent = JSON.stringify(formatted, null, 2);
  resultBox.className = succes ? '' : 'erreur';
  boutons.forEach(b => b.disabled = false);

  ajouterHistorique({ nom, code, succes, latence, serveur, instance: inst });
}

// Historique des appels
function ajouterHistorique({ nom, code, succes, latence, serveur, instance }) {
  const tbody = document.getElementById('historique');
  const vide = tbody.querySelector('.vide');
  if (vide) vide.remove();

  numeroHistorique++;

  const cellules = [
    { texte: '#' + numeroHistorique },
    { texte: new Date().toLocaleTimeString('fr-FR') },
    { texte: nom },
    { texte: code ?? '-', badge: succes ? 'ok' : 'ko' },
    { texte: latence.toFixed(0) + ' ms' },
    { texte: serveur !== null ? serveur + ' ms' : '-' },
    { texte: serveur !== null ? (latence - serveur).toFixed(0) + ' ms' : '-' },
    { texte: instance ? instance.invocations_sur_cette_instance : '-' },
    { texte: instance ? instance.demarrage : '-', badge: instance ? (instance.demarrage === 'Cold' ? 'cold' : 'hot') : null },
  ];

  const tr = document.createElement('tr');
  for (const c of cellules) {
    const td = document.createElement('td');
    if (c.badge) badge(td, c.texte, c.badge);
    else td.textContent = c.texte; // textContent : aucune injection HTML possible
    tr.appendChild(td);
  }
  tbody.prepend(tr);
}

function viderHistorique() {
  numeroHistorique = 0;
  document.getElementById('historique').innerHTML =
    '<tr class="vide"><td colspan="9">Aucun appel pour le moment</td></tr>';
}

document.querySelectorAll('.tab-btn[data-tab]').forEach(btn => {
  btn.addEventListener('click', () => activerOnglet(btn.dataset.tab));
});
document.getElementById('btnPassword')?.addEventListener('click', appelerPassword);
document.getElementById('btnPing')?.addEventListener('click', appelerPing);
document.querySelectorAll('.copy-btn[data-copy]').forEach(btn => {
  btn.addEventListener('click', () => copierValeur(btn.dataset.copy, btn));
});
document.getElementById('btnViderHistorique')?.addEventListener('click', viderHistorique);
