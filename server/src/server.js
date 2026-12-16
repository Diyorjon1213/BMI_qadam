import { app } from './app.js';
import { env } from './config/env.js';

app.listen(env.PORT, () => {
  console.log(`QADAM Server (Node.js ESM) ishga tushdi: http://localhost:${env.PORT}`);
});
