import bodyParser from 'body-parser';
import cookieParser from 'cookie-parser';
import express from 'express';
import path from 'node:path';
import mqtt from 'mqtt';

import db from './db';
import archive from './routes/archive';
import asset from './middleware/asset';
import auth from './routes/auth';
import deauth from './routes/deauth';
import index from './routes/index';
import jsonError from './middleware/error-json';
import clear from './routes/clear';
import message from './routes/message';
import unclear from './routes/unclear';
import noBlanks from './middleware/no-blanks';
import push from './routes/push';
import tasks from './tasks';
import security from './middleware/security';
import services from './routes/services';
import verify from './middleware/verify';
import version from './routes/version';
import { receiveMQTT } from './helpers/publish-message';

const app = express();
const router = express.Router();

app.disable('x-powered-by');

app.enable('trust proxy');

app.locals.config = {
    NOTIFIER_BADGE_BASE_URL: process.env.NOTIFIER_BADGE_BASE_URL || '/svg',
    NOTIFIER_BASE_URL: process.env.NOTIFIER_BASE_URL || '/',
    NOTIFIER_DB_DSN:
        process.env.NOTIFIER_DB_DSN ||
            'postgres://notifier@localhost:5432/notifier',
    NOTIFIER_HTTP_PORT: process.env.NOTIFIER_HTTP_PORT || 8080,
    NOTIFIER_PUBLIC_DIR:
        process.env.NOTIFIER_PUBLIC_DIR || path.resolve(__dirname, './public'),
    NOTIFIER_TRUSTED_IPS:
        `127.0.0,::1,${process.env.NOTIFIER_TRUSTED_IPS || ''}`,
    NOTIFIER_MQTT_BROKER: process.env.NOTIFIER_MQTT_BROKER || '',
    NOTIFIER_MQTT_TOPIC: 'notifier/+',
    NOTIFIER_TOKEN_CLEANUP_INTERVAL_SECONDS: 3600,
    NOTIFIER_MESSAGE_CLEANUP_INTERVAL_SECONDS: 1800,
};

app.locals.pushClients = new Map();

app.use(security);

app.use(cookieParser());

app.use(
    bodyParser.urlencoded({
        extended: true,
        limit: '5kb',
    }),
);

app.use(
    bodyParser.json({
        limit: '5kb',
    }),
);

app.use(noBlanks);

db.connect(app.locals.config.NOTIFIER_DB_DSN);

/**
 * Routes
 */
router.use(asset(app.locals.config.NOTIFIER_PUBLIC_DIR));

router.use(/^\/(login|logout)?$/, index);

router.use('/deauth', deauth);

router.use('/services', verify, services);

router.use('/auth', auth);

router.use('/message', verify, message);

router.use('/archive', verify, archive);

router.use('/message/clear', verify, clear);

router.use('/message/unclear', verify, unclear);

router.use('/push', verify, push);

router.use('/version', version);

app.use(app.locals.config.NOTIFIER_BASE_URL, router);

app.use(jsonError);

/**
 * Command mode, used for admin tasks
 */
if (process.argv.length > 2) {
    if (process.argv[2] === 'adduser') {
        const username = process.argv[3] || '';
        const password = process.argv[4] || '';
        if (username === '' || password === '') {
            console.error(`Usage: adduser [username] [password]`);
            process.exit(1);
        }

        try {
            await db.addUser(username, password);
            console.log('User added');
            process.exit();
        } catch (error) {
            console.error(error)
            process.exit(1);
        }
    }

    console.error('Unknown command');
    process.exit(1);
}

/**
 * Server mode
 */
const server = app.listen(app.locals.config.NOTIFIER_HTTP_PORT);

server.on('listening', async () => {
    console.log(`Listening on port ${app.locals.config.NOTIFIER_HTTP_PORT}`);
    console.log(`Trusting messages from ${ app.locals.config.NOTIFIER_TRUSTED_IPS }`);

    tasks.pruneTokens(app.locals.config.NOTIFIER_TOKEN_CLEANUP_INTERVAL_SECONDS);
    tasks.markExpiredMessagesRead(app.locals.config.NOTIFIER_MESSAGE_CLEANUP_INTERVAL_SECONDS);
});

if (!app.locals.config.NOTIFIER_MQTT_BROKER) {
    console.log('Skipping MQTT');
} else {
    const mqttClient = mqtt.connect(app.locals.config.NOTIFIER_MQTT_BROKER);

    mqttClient.on('connect', () => {
        mqttClient.subscribe(app.locals.config.NOTIFIER_MQTT_TOPIC, (err) => {
            if (err) {
                console.error(err)
                return
            }
            console.log(`Subscribed to MQTT topic ${app.locals.config.NOTIFIER_MQTT_TOPIC}`);
        });
    });

    mqttClient.on('disconnect', () => {
        console.log('Disconnected from MQTT broker');
    });

    mqttClient.on('error', (err) => {
        console.error(err);
    })

    mqttClient.on('message', (topic, message: Buffer) => {
        receiveMQTT(app, topic, message);
    });
}
