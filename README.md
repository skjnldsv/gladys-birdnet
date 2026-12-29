# BirdNET-Go for Gladys Assistant

Dashboard widgets for [Gladys Assistant](https://gladysassistant.com) showing the birds heard by your own [BirdNET-Go](https://github.com/tphakala/birdnet-go) station:

- **Most heard birds**: today, 7 days, 30 days or since the beginning.
- **Odd bird**: the most unusual species heard lately.
- **Latest birds**: the last species heard, one row each.

See the [documentation](docs/en.md) ([français](docs/fr.md)) for how to use them and how the odd bird is chosen.

## Requirements

- Gladys 5.1 or later
- BirdNET-Go running on your network, reachable from the machine that runs Gladys

## Install

In Gladys, open the integrations page and choose **Install from GitHub**, then paste the URL of this repository. In the configuration, enter the address of BirdNET-Go, for example `http://192.168.1.10:8080`, and press **Test the connection**.

## Development

```sh
npm ci
npm test
npm run lint
```

To try a local build, run `docker build -t gladys-birdnet:dev .` on the machine that runs Gladys. Then use the developer mode install in Gladys, with `gladys-birdnet:dev` as the image and the content of `gladys-assistant-integration.json` as the manifest.

To release, run the **Release** workflow from the Actions tab.

## License

[Apache-2.0](LICENSE). Based on the [Gladys integration template](https://github.com/GladysAssistant/integration-template-js). This project is not affiliated with BirdNET or BirdNET-Go.
