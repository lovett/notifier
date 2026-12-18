import bodyParser from 'body-parser';
import cookieParser from 'cookie-parser';
import express from 'express';
import path from 'node:path';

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
import mqtt from './mqtt';

const app = express();
const router = express.Router();

app.disable('x-powered-by');

app.enable('trust proxy');

app.locals.config = {
    badgeBaseURL: process.env.NOTIFIER_BADGE_BASE_URL || '/svg',
    baseURL: process.env.NOTIFIER_BASE_URL || '/',
    dbDSN: process.env.NOTIFIER_DB_DSN || 'postgres://notifier@localhost:5432/notifier',
    httpPort: process.env.NOTIFIER_HTTP_PORT || 8080,
    publicDir: process.env.NOTIFIER_PUBLIC_DIR || path.resolve(__dirname, './public'),
    trustedIPs: `127.0.0,::1,${process.env.NOTIFIER_TRUSTED_IPS}`,
    mqttBroker: process.env.NOTIFIER_MQTT_BROKER || '',
    mqttTopic: 'notifier/+',
    tokenCleanupSeconds: 3600,
    messageCleanupSeconds: 1800,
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

db.connect(app.locals.config.dbDSN);

router.use(asset(app.locals.config.publicDir));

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

app.use(app.locals.config.baseURL, router);

app.use(jsonError);

// Command mode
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

// Standard mode
const server = app.listen(app.locals.config.httpPort);

server.on('listening', async () => {
    console.log(`Listening on port ${app.locals.config.httpPort}`);
    console.log(`Trusting messages from ${ app.locals.config.trustedIPs }`);

    tasks.pruneTokens(app.locals.config.tokenCleanupSeconds);
    tasks.markExpiredMessagesRead(app.locals.config.messageCleanupSeconds);
});

if (app.locals.config.mqttBroker) {
    await mqtt.connect(app);
}
