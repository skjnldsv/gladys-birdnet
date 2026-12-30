# BirdNET-Go

See the birds your own [BirdNET-Go](https://github.com/tphakala/birdnet-go) station hears, right on your dashboard. There are three widgets:

- **Most heard birds**: who sings the most around your place, over the period you pick.
- **Latest birds**: the last species heard, one row each.
- **Odd bird**: the most unusual visitor of the last few days.

## Prerequisites

- Gladys 5.1 or later.
- BirdNET-Go running on your network and already hearing birds.

## Configuration

1. Enter the address of BirdNET-Go, for example `http://192.168.1.10:8080`, and save.
2. Press **Test the connection**. It tells you how many species it found.
3. Add the widgets from the dashboard editor.

Bird names come in the language you picked in BirdNET-Go. The integration only reads from it, it never changes anything there.

## How the odd bird is chosen

A bird is odd if it was never heard before the period you picked, or if it's less than 1% of everything your station has heard. If there are several, you get the rarest one.

During the first week every species is new, so the widget just says it's still learning. That's normal.

## Get told about an odd bird

1. Create a scene and add the trigger **An odd bird is heard**.
2. Add an action, for example **Send a message**. You can use the bird's name, its scientific name, how many times it was heard and the confidence.

It checks every five minutes, and tells you once per bird. That bird can come up again once it has been gone for a day or two. Birds that were already there when the integration starts don't count, and nothing is sent during the first week.

## Troubleshooting

- **Unreachable**: use the IP address of the machine, not `localhost`.
- **HTTP 401**: BirdNET-Go's private mode is on. The integration doesn't sign in, so that mode has to be off.
- **HTTP 403 or 404, but it works in your browser**: your reverse proxy probably only accepts your local network. Integrations run in their own Docker network, so allow it in the proxy or use the direct address of BirdNET-Go.
- **A bird that can't live near you**: check the coordinates in BirdNET-Go, or raise the minimum confidence.
