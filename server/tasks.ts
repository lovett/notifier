import db from './db';

// every 30 minutes
const taskInterval = 30 * 60 * 60 * 1_000;

async function run() {
    try {
        await db.pruneStaleTokens();
        await db.markExpiredMessagesRead();
    } catch (error) {
        console.log(`Task error: ${error}`);
    } finally {
        setTimeout(run, taskInterval);
    }
}
export default { run, }
