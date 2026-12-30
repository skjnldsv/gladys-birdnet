# BirdNET-Go

Retrouvez sur votre tableau de bord les oiseaux entendus par votre propre station [BirdNET-Go](https://github.com/tphakala/birdnet-go). Il y a trois widgets :

- **Oiseaux les plus entendus** : ceux qui chantent le plus chez vous, sur la période de votre choix.
- **Derniers oiseaux** : les dernières espèces entendues, une ligne chacune.
- **Drôle d'oiseau** : le visiteur le plus inhabituel de ces derniers jours.

## Prérequis

- Gladys 5.1 ou plus récent.
- BirdNET-Go installé sur votre réseau et qui entend déjà des oiseaux.

## Configuration

1. Saisissez l'adresse de BirdNET-Go, par exemple `http://192.168.1.10:8080`, puis enregistrez.
2. Cliquez sur **Tester la connexion**. Le nombre d'espèces trouvées s'affiche.
3. Ajoutez les widgets depuis l'éditeur du tableau de bord.

Les noms d'oiseaux sont dans la langue choisie dans BirdNET-Go. L'intégration ne fait que lire, elle n'y modifie jamais rien.

## Comment le drôle d'oiseau est choisi

Un oiseau est inhabituel s'il n'avait jamais été entendu avant la période choisie, ou s'il représente moins de 1 % de tout ce que votre station a entendu. S'il y en a plusieurs, c'est le plus rare qui s'affiche.

La première semaine, toutes les espèces sont nouvelles. Le widget indique donc qu'il découvre encore les habitués, c'est normal.

## Être prévenu d'un drôle d'oiseau

1. Créez une scène et ajoutez le déclencheur **Un drôle d'oiseau est entendu**.
2. Ajoutez une action, par exemple **Envoyer un message**. Vous pouvez y mettre le nom de l'oiseau, son nom scientifique, le nombre de fois où il a été entendu et la confiance.

La vérification a lieu toutes les cinq minutes, avec un seul message par oiseau. Le même oiseau peut revenir après un ou deux jours d'absence. Les oiseaux déjà là au démarrage de l'intégration ne comptent pas, et rien n'est envoyé la première semaine.

## Dépannage

- **Injoignable** : utilisez l'adresse IP de la machine, pas `localhost`.
- **HTTP 401** : le mode privé de BirdNET-Go est activé. L'intégration ne se connecte pas à un compte, il faut donc désactiver ce mode.
- **HTTP 403 ou 404, alors que tout marche dans le navigateur** : votre reverse proxy n'accepte sans doute que votre réseau local. Les intégrations tournent dans leur propre réseau Docker : autorisez-le dans le proxy, ou utilisez l'adresse directe de BirdNET-Go.
- **Un oiseau qui ne peut pas vivre chez vous** : vérifiez les coordonnées dans BirdNET-Go, ou augmentez la confiance minimale.
