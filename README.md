# Notifier
A web service for sending yourself notifications.

It provides:
  - an HTTP endpoint for receiving messages
  - a browser UI for viewing them
  - relay to another service via webhook


## Deployment
The application runs as a Podman container managed by systemd.

The container image is not hosted in a public registry. Build it locally by running `scripts/image.sh`.


## Configuration
The application is configured by environment variables. The active configuration is displayed when the server starts.

`NOTIFIER_BADGE_BASE_URL`: Messages can specify a badge icon as a filename. This value determines the rest of the URL.
Default: `/svg`.

`NOTIFIER_BASE_URL`: The root URL path of the application.
Default: `/`.

`NOTIFIER_DB_DSN`: The connection string for the Postgres database.
Default: `postgres://notifier@localhost:5432/notifier`.

`NOTIFIER_HTTP_PORT`: The port the server should listen on.
Default: `8080`.

`NOTIFIER_MQTT_BROKER`: URL of an MQTT broker that will publish messages to the application.
Default: empty.

`NOTIFIER_PUBLIC_DIR`: The filesystem path of the public directory.
Default: `./public`.

`NOTIFIER_TRUSTED_IPS`: A comma-separated list of IP addresses or subnets that are allowed to send messages without providing a username/password pair. They can instead use the username for both values. Addresses are matched by string prefix, so `192.168.0` covers that entire subnet. The subnets `127.0.0` and `::1` are always trusted.


## Database setup
Postgres is the only supported database.

Using the default value for `NOTIFIER_DB_DSN` described above, database creation would look something like:

```
sudo -u postgres createuser notifier
sudo -u postgres createdb -O notifier notifier
```

The database schema should be manually populated using the files in the schema directory, applied sequentially:

```
psql -U notifier notifier -f schema/00-base-schema.sql
```

The Postgres `pg_hba.conf` should have a setup like this:

```
# TYPE  DATABASE        USER            ADDRESS                 METHOD
host    sameuser        notifier        samenet                 trust
local   sameuser        notifier                                trust
```

For this to work, the `postgresql.conf` file should contain:

```
listen_addresses = '*'
```

Other approaches are possible, but this one is decent.

## MQTT
If the NOTIFIER_MQTT_BROKER environment variable is set, notifier will connect to it at startup and subscribe to the topic `notifier/+`.

MQTT message payloads should contain a JSON string of message fields described above. The MQTT broker should send new messages to `notifier/send`. Remvoals should be sent to `notifier/clear` and specify a localId.

MQTT message payloads must specify a recipient so that notifier can direct them to the intended user. An MQTT message can only have one recipient.


## User setup
Notifier is multi-user. To add a user via the container image, run:

```
./scripts/image.sh
podman run --rm notifier adduser myusername mypassword
```

The non-container equivalent is:

```
bun server/server.ts adduser myusername mypassword
```


## Sending Messages
The endpoint for sending messages is `/message`. It accepts POST requests with the following fields, all of which are optional except for title:

**body**: A short blurb. A supplement to the title field.

**deliveryStyle**: If _whisper_, the server should accept and display the message but not send webhooks or in-browser notifications.

**expiresAt**: The lifetime of the message specified in relative units (such as "1 hour" or "45 minutes") from the time it is received. The server will clear the message automatically when the expiration is reached.

**badge**: The filename of a image to use as the message icon.  This file should be available under the base URL set by `NOTIFIER_BADGE_BASE_URL`.

**group**: A keyword used to color-coordinate related messages. Notifier has built-in styling for the following values: computer, email, web, reminder, calendar, sysdown, sysup, chore, financial, timer.

**localId**: A way of grouping related messages. When multiple messages have the same localId, the newest one replaces the others.

**title**: The purpose of the message, similar to the subject line of an email. This field is required.

**url**: An offsite link. When set, the notification is clickable in the browser UI.

**recipient**: Username of the user that should receive the message.

## What it's made of
  - [Mithril](https://mithril.js.org/)
  - [Server-sent events](https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events)
  - [Express](https://expressjs.com/)
  - [Bun](https://bun.sh/)
  - [Typescript](https://www.typescriptlang.org/)


## Attribution
This project uses icons from [Bootstrap](https://github.com/twbs/icons).
