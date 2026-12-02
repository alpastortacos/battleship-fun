import { createApp } from './app.js';
import { log } from './logger.js';

const port = Number(process.env.PORT ?? 3001);
createApp().listen(port, () => log.info('server_started', { port }));
