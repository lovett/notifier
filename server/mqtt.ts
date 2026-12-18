import type * as express from 'express';
import mqtt from 'mqtt';

import Message from './Message';
import db from './db';
import publishMessage from './helpers/publish-message';

export default {
    connect: async (app: express.Application) => {
        const client = mqtt.connect(app.locals.config.NOTIFIER_MQTT_BROKER);

        client.on('connect', () => {
            onConnect(client, app)
        });

        client.on('disconnect', () => {
            onDisconnect();
        });

        client.on('error', (err) => {
            onError(err)
        })

        client.on('message', (topic, message: Buffer) => {
            onMessage(app, topic, message);
        });
    }
}

function onConnect(client: mqtt.MqttClient, app: express.Application) {
    const topic = app.locals.config.NOTIFIER_MQTT_TOPIC;
    client.subscribe(topic, (err) => {
        if (err) {
            console.error(err)
            return
        }
        console.log(`Subscribed to MQTT topic ${topic}`);
    });
}

function onDisconnect() {
    console.log('Disconnected from MQTT broker');
}

function onError(err: Error) {
    console.error('MQTT error', err);
}

async function onMessage(app: express.Application, topic: string, buf: Buffer) {
    if (buf.length === 0) {
        console.error('Ignoring empty MQTT message');
        return;
    }

    let payloadJSON: unknown;

    try {
        payloadJSON = JSON.parse(buf.toString());
    } catch (_err) {
        console.error('Unable to parse MQTT message as JSON');
        return;
    }

    if (typeof payloadJSON !== 'object' || payloadJSON === null) {
        return;
    }

    if (!('recipient' in payloadJSON)) {
        console.error('Ignoring MQTT message no recipient');
        return;
    }

    const user = await db.getUser(payloadJSON.recipient as string);
    if (!user) {
        console.error(`Ignoring MQTT message with unknown recipient`);
        return;
    }

    const [_, action] = topic.split('/', 2);

    if (action === 'send') {
        const m = new Message(payloadJSON as Partial<Message>);
        await db.addMessages(user.id, [m]);
        publishMessage(app, user.id, m);
        return;
    }

    if (action === 'clear') {
        if (!('localId' in payloadJSON)) {
            console.error('Cannot clear MQTT message with no localId');
            return;
        }

        const publicIds = await db.getRetractableMessageIds(
            user.id,
            payloadJSON.localId as string,
        );

        await db.markMessagesRead(user.id, publicIds);
        for (const id of publicIds) {
            publishMessage(app, user.id, null, id);
        }

        return;
    }
}
