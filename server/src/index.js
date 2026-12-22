import { createApp } from './app.js';
import { config } from './config.js';

const app = createApp({ cfg: config });

app.listen(config.port, () => {
  console.log(`BriefReady server listening on http://localhost:${config.port} (mode=${config.mode})`);
});
