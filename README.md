# Corolle — Des fleurs qui parlent pour vous.

Projet vitrine : l'application d'une maison florale (marque, clients et données fictifs). Côté client, un atelier pour composer son bouquet tige par tige et une boutique avec livraison sur créneau ; côté boutique, le suivi des commandes, du stock et des chiffres. Le tout sur une seule page.

## Ouvrir
Double-cliquez sur `index.html`. Aucun serveur, aucune connexion ni clé API n'est nécessaire : les polices (Fraunces et Inter, licence SIL OFL) sont intégrées dans `fonts.css` et le moteur 3D est fourni déjà construit (`atelier3d.js`).

## Fonctions
- **Accueil** : une grande fleur qui s'ouvre pétale par pétale, des pétales qui tombent, des compteurs animés.
- **Atelier bouquet en 3D** : chaque fleur et chaque feuillage est modélisé par le code (pétales courbés un par un, cœurs, étamines, tiges, feuilles) avec lumière, ombres et reflets. Glissez une fleur dans le vase (ou touchez « + ») : la tige pousse et la gerbe grandit avec le nombre de tiges. On fait tourner le bouquet au doigt ou à la souris.
- **Couleurs par fleur** : chaque variété propose ses propres couleurs (ex. tulipe orange, rouge, jaune, rose, blanche, violette), à choisir avant l'ajout ou après coup.
- **Toucher une tige** : elle s'entoure d'un halo ; on change sa couleur ou on la supprime (bouton ou touche Suppr). La liste « Votre composition » permet aussi d'ajouter ou de retirer une tige de chaque couleur.
- **Vue de dessus** : la caméra passe au-dessus du bouquet ; on glisse chaque fleur à l'endroit voulu, et la place est mémorisée. « Réarranger » propose une nouvelle composition automatique.
- **Emballage** : kraft, papier de soie, papier coréen ou feutrine ; couleur extérieure, couleur intérieure et ruban au choix, avec nuancier libre pour n'importe quelle couleur.
- **Jauge d'harmonie** : un score sur 100 basé sur les règles du métier (feuillage, nombre impair de fleurs principales, 2 à 4 couleurs, touche légère, au moins 9 tiges).
- **Boutique** : 8 créations prêtes à offrir, rendues avec le même moteur 3D, filtres par occasion, recherche avec surlignage, tri par prix, « Personnaliser » qui recharge le bouquet dans l'atelier.
- **Roue des saisons** : un anneau par fleur, un arc par saison ; le curseur ou un clic sur un mois fait tourner l'aiguille et met en avant les fleurs de saison.
- **Panier et commande** : quantités, livraison offerte dès 80 DT, choix du jour et du créneau (créneaux complets ou passés désactivés), formulaire vérifié champ par champ (téléphone à 8 chiffres), confirmation animée.
- **Commandes (kanban)** : 4 colonnes (À préparer, En atelier, En livraison, Livrée), glisser-déposer à la souris ou par la poignée ⠿ au toucher, flèche « étape suivante », flèches du clavier, recherche.
- **Stock & fraîcheur** : anneaux de fraîcheur selon la tenue en vase, statut (Frais, À écouler, Critique), alertes de stock bas, filtres et réapprovisionnement.
- **Chiffres** : indicateurs animés, courbe du chiffre d'affaires avec info-bulles (12 ou 6 semaines), donut des fleurs vendues interactif. Une nouvelle commande met à jour le kanban, le stock et les graphiques.
- **Confort** : thème clair / sombre, 100 % responsive, tout est mémorisé dans le navigateur (`localStorage`), navigation au clavier, fenêtres avec focus piégé et touche Échap.

## Structure
```
index.html      structure de la page
style.css       design, animations, responsive, thème sombre
app.js          logique (atelier, boutique, saisons, panier, kanban, stock, graphiques)
atelier3d.js    moteur 3D construit (ne pas modifier à la main)
src/            source du moteur 3D (fleurs, papier, ruban, caméra, vue de dessus)
package.json    reconstruire le moteur : npm install puis npm run build
fonts.css       polices intégrées en base64
img/            icône du site
tests/          tests de bout en bout Playwright + résultats
```

## Tests
```
pip install playwright
python -m playwright install chromium
python tests/test_e2e.py
```
24 scénarios joués en desktop (1440×900) et en mobile (390×844, tactile), soit 48 tests, avec contrôle des erreurs console et du débordement horizontal. Résultats détaillés dans `tests/RESULTATS.md`.

## Technologies
HTML, CSS et JavaScript natifs, sans framework. 3D avec three.js (WebGL), embarqué dans `atelier3d.js` ; SVG pour les icônes et les graphiques. Si le navigateur ne gère pas WebGL, l'atelier bascule automatiquement sur un rendu illustré.

---
Conception et développement : **Rayen Ayed (Ranos)** — Instagram [@rayen_ayed_ranos](https://www.instagram.com/rayen_ayed_ranos/)
