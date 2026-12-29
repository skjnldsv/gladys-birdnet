# BirdNET-Go

Three dashboard widgets fed by your own [BirdNET-Go](https://github.com/tphakala/birdnet-go) station.

- **Most heard birds**: the species heard the most, over the period you pick.
- **Odd bird**: the most unusual species heard lately at your station.
- **Latest birds**: the last species heard, one row each.

## Prerequisites

- Gladys 5.1 or later.
- BirdNET-Go running on your network and already detecting birds.

## Configuration

Enter the BirdNET-Go address, for example `http://192.168.1.10:8080`, save, then press **Test the connection**. Then add the widgets from the dashboard editor.

Bird names come in the language set in BirdNET-Go.

## How the odd bird is chosen

A bird is odd when it was never heard before the chosen window, or when it makes up less than 1% of everything the station has heard. The rarest one is shown. Nothing is shown during the first week, when every species is new.

## Troubleshooting

- **Unreachable**: use the IP address of the machine, not `localhost`.
- **HTTP 401**: BirdNET-Go's private mode is on. The integration does not sign in, so turn that mode off.
- **Unlikely species**: check the coordinates in BirdNET-Go, or raise the minimum confidence.
