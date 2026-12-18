import { setTimeout } from 'node:timers/promises';

import db from './db';

export default {
    pruneTokens: async (intervalSeconds: number) => {
        while (true) {
            try {
                await db.pruneStaleTokens();
            } catch (error) {
                console.log(error);
            } finally {
                await setTimeout(intervalSeconds * 1000, null, {ref: false});
            }
        }
    },

    markExpiredMessagesRead: async (intervalSeconds: number) => {
        while (true) {
            try {
                await db.markExpiredMessagesRead();
            } catch (error) {
                console.log(error);
            } finally {
                await setTimeout(intervalSeconds * 1000, null, {ref: false});
            }
        }
    }
}
