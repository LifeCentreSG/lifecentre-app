# Bus arrival times: the LTA key

The app's "Around you" section on Home shows live bus times from LTA DataMall. The times are fetched by a small Cloudflare
Worker, `lifecentre-bus`, on the church's Cloudflare account (hello@lifecentre.sg). The Worker holds the church's LTA
Account Key as a secret named `LTA_ACCOUNT_KEY`. The key is never in this repository, in the app, or in any chat.

- Worker address: https://lifecentre-bus.lifecentre-app-prototype.workers.dev
- Its settings: https://dash.cloudflare.com/cea7dea349ddbdadca0d69ee74bd7965/workers/services/view/lifecentre-bus/production/settings

Open the Worker's address in a browser at any time. It answers with one sentence:

| It says | What it means | The app |
|---|---|---|
| Waiting for the LTA key | No key has been added yet | The bus section is hidden |
| LTA refused the key | A key is there, but LTA does not accept it (mistyped, or not yet active) | Hidden |
| LTA is not answering | The key is there; LTA's service is down or slow | Hidden |
| Working | LTA accepted the key | The bus section shows, within about 5 minutes |

No code change and no new deploy is needed for any of the steps below.

## Getting a key

Request one, free, at https://datamall.lta.gov.sg/content/datamall/en/request-for-api.html with hello@lifecentre.sg.
LTA emails the Account Key.

## Adding the key

1. Sign in at https://dash.cloudflare.com as hello@lifecentre.sg.
2. Open **Workers & Pages**, then **lifecentre-bus**.
3. Open **Settings**, find **Variables and Secrets**, and press **Add**.
4. Type: **Secret**. Variable name: `LTA_ACCOUNT_KEY` (exactly this). Value: paste the key. Press **Deploy**.
5. Open the Worker's address. It should say **Working** within a minute. The first time, the Worker also fetches the list
   of every bus stop from LTA (about 11 calls) and saves it in the church's storage bucket as `bus/stops.json`.

From a computer signed in to wrangler as hello@, this does the same (it asks for the key without showing it):

```
npx wrangler@4 secret put LTA_ACCOUNT_KEY --config cloudflare/bus/wrangler.toml
```

## Replacing the key

In the same place, press the pencil beside `LTA_ACCOUNT_KEY`, paste the new key, and press **Deploy**. The old key stops
being used straight away.

## Removing the key

In the same place, press the bin beside `LTA_ACCOUNT_KEY` and **Deploy** (or `npx wrangler@4 secret delete LTA_ACCOUNT_KEY
--config cloudflare/bus/wrangler.toml`). The Worker says "Waiting for the LTA key" again and the app hides the bus section
within about 5 minutes. The saved list of stops stays in the bucket and is harmless.

## Deploying the Worker's code (only when cloudflare/bus/src changes)

```
npx wrangler@4 deploy --config cloudflare/bus/wrangler.toml
```

A deploy keeps the secret. Tests: `node --test cloudflare/tests/bus.test.mjs` (made-up LTA answers; no key needed).

## What it costs

Nothing, within Cloudflare's free allowance: 100,000 Worker requests a day, and the bucket is read and written a handful
of times a day. One phone with one stop open asks twice a minute. Each stop's answer is shared for 20 seconds, so many
phones on the same stop make one LTA call between them. LTA allows 10 million calls a day.

## Terms that apply

LTA's data is used under the Singapore Open Data Licence. The app shows "Source: LTA DataMall, under the Singapore Open Data Licence" in plain words, with no link, because LTA's key email says products must not hyperlink to DataMall. It uses no LTA logo or artwork.

LTA disables a key after 90 days without use. The Worker refreshes the stop list from LTA every week, which keeps the key in use.

## The map

The map in the Bus arrivals tile is drawn by OpenFreeMap (https://openfreemap.org) from OpenStreetMap data, with the
MapLibre GL JS library kept in `app/vendor`. It needs no key and no account, and is free. The credit under the map
("© OpenMapTiles, Data from OpenStreetMap") is required and must stay. OpenFreeMap is run on donations with no promise
of service: if it ever stops, the app simply shows the list without the map. To use another map, change `MAP_STYLE` in
`app/js/bus-map.js`.
