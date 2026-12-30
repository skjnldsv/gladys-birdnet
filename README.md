# BirdNET-Go for Gladys Assistant

Got a microphone in the garden and [BirdNET-Go](https://github.com/tphakala/birdnet-go) listening to it? This puts the birds it hears on your [Gladys Assistant](https://gladysassistant.com) dashboard, with their pictures.

![Three widgets on a Gladys dashboard: most heard birds, latest birds and odd bird](docs/images/widgets.jpg)

_Made-up station, real widgets._

## The widgets

- **Most heard birds**: who sings the most around your place. Today, the last 7 days, the last 30 or since the beginning.
- **Latest birds**: who just stopped by. One row per species, so a very chatty robin doesn't fill the whole list.
- **Odd bird**: the one you don't usually get. Either it has never been heard before, or it's less than 1% of everything your station has picked up.

Names come in whatever language you picked in BirdNET-Go. The rest is in English and French.

## Get told about an odd bird

There's a scene trigger too: **An odd bird is heard**. Use it to send yourself a message, with the bird's name, how many times it was heard and the confidence. It checks every five minutes and tells you once per bird.

## Install it

You need Gladys 5.1 or later, and a BirdNET-Go that Gladys can reach on your network.

1. In Gladys, go to the integrations page, choose **Install from GitHub** and paste `https://github.com/skjnldsv/gladys-birdnet`.
2. Enter the address of your BirdNET-Go, something like `http://192.168.1.10:8080`, and save.
3. Press **Test the connection**. It tells you how many species it found.
4. Add the widgets from the dashboard editor.

It only ever reads from BirdNET-Go, it never changes anything there.

## Good to know

**The odd bird is quiet for the first week.** Everything is new at that point, so nothing is really odd yet. It says it's still learning, that's normal.

**It gets a 404 but BirdNET-Go works fine in your browser?** If you go through a reverse proxy that only lets your local network in, it's probably blocking Gladys. Integrations run in their own Docker network, so they don't look like a machine on your LAN. Use the direct address of BirdNET-Go, or allow that network in your proxy.

**It shows a bird that can't possibly live near you?** BirdNET makes mistakes, and rare birds are where they show. Check the coordinates in BirdNET-Go first, then raise the minimum confidence in the integration.

There's a bit more in the [documentation](docs/en.md) ([en français](docs/fr.md)). Still stuck? [Open an issue](https://github.com/skjnldsv/gladys-birdnet/issues).

## Hacking on it

```sh
npm ci
npm test
npm run lint
```

To try your changes for real, build the image on the machine that runs Gladys:

```sh
docker build -t gladys-birdnet:dev .
```

Then in **Install from GitHub**, open the developer mode, enter `gladys-birdnet:dev` as the image and paste the content of `gladys-assistant-integration.json` as the manifest.

Releases go through the **Release** workflow, in the Actions tab.

## Credits

Built on the [Gladys integration template](https://github.com/GladysAssistant/integration-template-js), under the [Apache-2.0](LICENSE) license. Not affiliated with BirdNET or BirdNET-Go.

The photos in the screenshot come from BirdNET-Go, through [Avicommons](https://avicommons.org), and keep their own licenses:

- Robin, blue tit, goldfinch, goldcrest and bullfinch: Francis C. Franklin, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/)
- Blackbird: Andreas Trepte, [CC BY-SA 2.5](https://creativecommons.org/licenses/by-sa/2.5/)
- Jay: Luc Viatour, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/)
- Nuthatch: Frank Vassen, [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/)
- Starling: Adam Jackson, [CC0](https://creativecommons.org/publicdomain/zero/1.0/)
