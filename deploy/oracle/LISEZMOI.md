# Héberger CYGNOS gratuitement sur Oracle Cloud (Always Free)

Site complet : administration, candidatures, assistant IA, base SQLite sur le disque de la machine. HTTPS automatique avec Caddy. Sauvegarde chaque nuit (14 copies).

## Avant de commencer

- Une **carte bancaire** est demandée à l'inscription Oracle (vérification). Reste sur l'offre « Always Free » : rien n'est débité.
- Oracle peut **arrêter une machine Always Free jugée inactive** (7 jours avec CPU, réseau et mémoire sous 20 %). Un petit site peut y tomber : surveille tes e-mails Oracle, et la machine peut être redémarrée depuis la console. Passer en « Pay As You Go » évite cet arrêt et reste gratuit tant que tu restes dans les limites Always Free, mais cela demande d'ajouter une carte : à toi de décider.
- Garde toujours une copie récente de la base et de `DATA_KEY` ailleurs (ordinateur, clé USB).

## 1. Nom de domaine gratuit (DuckDNS)

1. Va sur `duckdns.org`, connecte-toi, crée un sous-domaine (par exemple `cygnos` → `cygnos.duckdns.org`).
2. L'adresse IP viendra à l'étape 3.

## 2. Créer la machine Oracle

1. Compte sur `cloud.oracle.com` (choisis la région avec soin : elle ne se change pas).
2. Compute → Instances → Create instance.
3. Image : **Ubuntu 24.04**. Forme (shape) : **VM.Standard.A1.Flex**, 2 OCPU, 12 Go (limite Always Free actuelle). Si « Out of capacity », réessaie plus tard ou prends **VM.Standard.E2.1.Micro** (1 Go : la compilation est lente, mais le script ajoute de la mémoire d'appoint).
4. Réseau : laisse l'adresse IP publique. **Télécharge la clé SSH privée** proposée, garde-la précieusement.
5. Après création, note l'**adresse IP publique**.
6. Ouvre les ports : Networking → Virtual Cloud Networks → ton réseau → Security Lists → Default → **Add Ingress Rules** : Source `0.0.0.0/0`, protocole TCP, port de destination `80`, puis une seconde règle pour `443`.

## 3. Relier le nom à la machine

Sur duckdns.org, colle l'adresse IP publique dans la case « current ip » de ton sous-domaine, puis « update ip ».

## 4. Installer le site

Depuis ton ordinateur (PowerShell sous Windows) :

```
ssh -i chemin\vers\cle.key ubuntu@ADRESSE_IP
```

Puis, sur la machine :

```
curl -fsSL https://raw.githubusercontent.com/saadkardad8-gif/CYGNOS-/main/deploy/oracle/install.sh -o install.sh
```

Le dépôt est privé : si cette commande échoue, copie le contenu du fichier `install.sh` avec `nano install.sh`. Ensuite :

```
bash install.sh cygnos.duckdns.org git@github.com:saadkardad8-gif/CYGNOS-.git
```

Le script affiche une **clé publique** : sur GitHub, dépôt → Settings → Deploy keys → Add deploy key (titre `oracle`, sans accès en écriture), colle-la, puis reviens appuyer sur Entrée.

## 5. Déménager depuis Railway (sans rien perdre)

1. Sur l'ancien site : Administration → Paramètres → **Télécharger le fichier de la base (.db)**. (Cette fonction est dans la dernière version : attends qu'elle soit déployée sur Railway.)
2. Dans Railway → Variables, relève `DATA_KEY`, `SESSION_SECRET` et `ADMIN_PASSWORD`. **Ne les envoie à personne.**
3. Sur la machine Oracle : `sudo nano /opt/cygnos/site/.env.local` et remplace ces trois lignes par celles de Railway. Ajoute aussi tes autres variables (`ANTHROPIC_API_KEY`, `BREVO_API_KEY`, etc.).
4. Envoie le fichier de base, depuis ton ordinateur :
   ```
   scp -i chemin\vers\cle.key base-cygnos-AAAA-MM-JJ.db ubuntu@ADRESSE_IP:/tmp/base.db
   ```
   puis, sur la machine :
   ```
   sudo mkdir -p /opt/cygnos/site/data
   sudo mv /tmp/base.db /opt/cygnos/site/data/cygnos_bastion.db
   sudo chown -R cygnos:cygnos /opt/cygnos/site/data
   ```
   Sans `DATA_KEY` identique, les candidatures déjà enregistrées seraient illisibles.

Si tu repars de zéro (pas de déménagement), saute cette étape : `install.sh` a déjà créé de nouvelles clés. Note le mot de passe de démarrage affiché.

## 6. Démarrer

```
sudo systemctl start cygnos
sudo systemctl status cygnos
```

Ouvre `https://cygnos.duckdns.org`. Le certificat HTTPS peut mettre une minute à apparaître.

## Au quotidien

- **Mettre à jour le site** (après un changement poussé sur GitHub) : `cygnos-maj`
- **Journaux** : `sudo journalctl -u cygnos -n 100 --no-pager`
- **Sauvegardes** : `/opt/cygnos/cygnos-sauvegardes/` (chaque nuit à 3 h). Télécharge-les de temps en temps hors de la machine.
- **Restaurer** : `sudo systemctl stop cygnos`, copie une sauvegarde vers `/opt/cygnos/site/data/cygnos_bastion.db`, `sudo chown cygnos:cygnos` dessus, puis `sudo systemctl start cygnos`.
