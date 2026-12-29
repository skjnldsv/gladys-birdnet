# BirdNET-Go

Trois widgets de tableau de bord alimentés par votre propre station [BirdNET-Go](https://github.com/tphakala/birdnet-go).

- **Oiseaux les plus entendus** : les espèces les plus entendues sur la période choisie.
- **Drôle d'oiseau** : l'espèce la plus inhabituelle entendue récemment chez vous.
- **Derniers oiseaux** : les dernières espèces entendues, une ligne chacune.

## Prérequis

- Gladys 5.1 ou plus récent.
- BirdNET-Go installé sur votre réseau et qui détecte déjà des oiseaux.

## Configuration

Saisissez l'adresse de BirdNET-Go, par exemple `http://192.168.1.10:8080`, enregistrez, puis cliquez sur **Tester la connexion**. Ajoutez ensuite les widgets depuis l'éditeur du tableau de bord.

Les noms d'oiseaux sont dans la langue réglée dans BirdNET-Go.

## Comment le drôle d'oiseau est choisi

Un oiseau est inhabituel s'il n'avait jamais été entendu avant la période choisie, ou s'il représente moins de 1 % de tout ce que la station a entendu. Le plus rare est affiché. Rien n'est affiché la première semaine, quand toutes les espèces sont nouvelles.

## Dépannage

- **Injoignable** : utilisez l'adresse IP de la machine, pas `localhost`.
- **HTTP 401** : le mode privé de BirdNET-Go est activé. L'intégration ne se connecte pas à un compte, désactivez ce mode.
- **Espèces improbables** : vérifiez les coordonnées dans BirdNET-Go, ou augmentez la confiance minimale.
