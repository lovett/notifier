import type * as express from 'express';
import * as http from 'node:http';
import * as https from 'node:https';
import db from '../db';
import Message from '../Message';

function publishWebhook(message: Message, url: string): void {
    const payload = JSON.stringify(message);
    const endpoint = new URL(url);

    const options = {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Content-Length': Buffer.byteLength(payload),
            'User-Agent': 'notifier',
        },
    };

    let req = https.request(endpoint, options);

    if (endpoint.protocol === 'http:') {
        req = http.request(endpoint, options);
    }

    req.on('error', (err) => {
        console.error(
            `Webhook POST to ${url} for ${message.publicId} failed: ${err.message}`,
        );
    });

    req.once('response', (res: http.IncomingMessage) => {
        console.info(
            `Webhook POST to ${url} for ${message.publicId} returned ${res.statusCode}`,
        );
    });

    req.end(payload);
}

export async function receiveMQTT(
    app: express.Application,
    topic: string,
    buf: Buffer
) {
    let message: Message;
    const [_, action] = topic.split('/', 2);

    if (buf.length === 0) {
        console.error('Ignoring empty MQTT message');
        return;
    }

    try {
        message = JSON.parse(buf.toString())
    } catch (_err) {
        console.error('Unable to parse MQTT message as JSON');
        return;
    }

    if (!Object.hasOwn(message, 'recipient')) {
        console.error('Ignoring MQTT message without recipient');
    }

    const user = await db.getUser(message.recipient);
    if (!user) {
        console.error(`Ignoring MQTT message with unknown recipient: ${message.recipient}`);
        return;
    }

    if (action === 'clear') {
        const publicIds = await db.getRetractableMessageIds(
            user.id,
            message.localId,
        );

        await db.markMessagesRead(user.id, publicIds);
        for (const id of publicIds) {
            publishMessage(app, user.id, null, id);
        }
    }

    if (action === 'send') {
        const m = new Message(message);
        await db.addMessages(user.id, [m]);
        publishMessage(app, user.id, m);
    }
}

function publishMessage(
    app: express.Application,
    userId: number,
    message?: Message | null,
    retractionId?: string | null
) {
    let jsonMessage = '';

    if (message) {
        message.urlizeBadge(app.locals.config.NOTIFIER_BADGE_BASE_URL);
        jsonMessage = JSON.stringify(message);
        console.info(
            `Publishing ${message.publicId}, localId=${message.localId || 'none'}`,
        );
    }

    if (retractionId) {
        jsonMessage = JSON.stringify({ retracted: retractionId });
        console.info(`Retracting ${retractionId}`);
    }

    if (!jsonMessage) {
        return;
    }

    const pushClients = app.locals.pushClients.get(userId);

    if (pushClients) {
        for (const res of pushClients.values()) {
            res.write(`event: message\ndata: ${jsonMessage}\n\n`);
        }
    }

    if (message && message.deliveryStyle !== 'whisper') {
        (async (): Promise<void> => {
            const urls = await db.getWebhookUrls(userId);
            for (const url of urls) {
                publishWebhook(message, url);
            }
        })();
    }
};

export default publishMessage;
