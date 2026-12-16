/* Page « hors ligne » : revérifie le site toutes les 15 à 20 secondes et recharge dès qu'il répond. */
(function () {
  'use strict';
  var MIN = 15, MAX = 20;        // secondes entre deux vérifications (tirées au hasard : évite que tous les visiteurs reviennent en même temps)
  var etat = document.getElementById('etat');
  var barre = document.getElementById('barre');
  var message = document.getElementById('message');
  var titre = document.getElementById('titre');
  var bouton = document.getElementById('reessayer');
  var restant = 0, total = 0, minuteur = null, enCours = false;

  var delai = function () { return MIN + Math.floor(Math.random() * (MAX - MIN + 1)); };
  var texteMessage = function () {
    titre.textContent = navigator.onLine === false ? 'Pas de connexion : j’attends le retour du Wi-Fi' : 'Le site est momentanément injoignable';
    message.textContent = navigator.onLine === false
      ? 'Votre appareil semble hors connexion. Vérifiez votre Wi-Fi ou vos données mobiles : la page se rechargera toute seule au retour de la connexion.'
      : 'Le site du club redémarre ou est en maintenance. Cette page se recharge toute seule dès qu’il répond de nouveau : vous n’avez rien à faire.';
    document.body.classList.toggle('hors-connexion', navigator.onLine === false);
  };
  var afficher = function () {
    etat.innerHTML = 'Prochaine vérification dans <b id="compte">' + restant + '</b> s';
    barre.style.setProperty('--p', Math.round(((total - restant) / total) * 100) + '%');
  };
  var programmer = function () {
    clearInterval(minuteur);
    total = restant = delai();
    texteMessage();
    afficher();
    minuteur = setInterval(function () {
      restant -= 1;
      if (restant <= 0) { verifier(); } else { afficher(); }
    }, 1000);
  };
  var recharger = function () {
    // Garde-fou : si le site répond à /api/sante mais que la page elle-même échoue encore, on ne boucle pas à toute vitesse.
    try {
      var dernier = Number(sessionStorage.getItem('cygnos-reprise') || 0);
      if (Date.now() - dernier < 10000) return false;
      sessionStorage.setItem('cygnos-reprise', String(Date.now()));
    } catch (e) { /* stockage indisponible : on recharge quand même */ }
    // Servie par le service worker, cette page porte l'adresse de la page demandée : on la recharge. Ouverte directement, on va à l'accueil.
    if (location.pathname === '/hors-ligne.html') location.replace('/'); else location.reload();
    return true;
  };
  var verifier = function () {
    if (enCours) return;
    enCours = true;
    clearInterval(minuteur);
    bouton.disabled = true;
    etat.textContent = 'Vérification en cours…';
    var arret = new AbortController();
    var delaiMax = setTimeout(function () { arret.abort(); }, 8000);
    fetch('/api/sante?t=' + Date.now(), { cache: 'no-store', signal: arret.signal })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) { return !!(d && d.ok); }, function () { return false; })
      .then(function (ok) {
        clearTimeout(delaiMax);
        enCours = false;
        bouton.disabled = false;
        if (!(ok && recharger())) programmer();
      });
  };

  bouton.addEventListener('click', verifier);
  window.addEventListener('online', verifier);
  window.addEventListener('offline', texteMessage);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) verifier(); });
  programmer();
})();
