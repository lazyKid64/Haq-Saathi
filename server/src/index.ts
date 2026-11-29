import { createApp } from './app';
import { loadConfig } from './config';

const config = loadConfig();
const app = createApp(config);

app.listen(config.port, () => {
  console.log(
    `Haq Saathi listening on http://localhost:${config.port} (mode: ${config.mock ? 'demo/mock' : `llm:${config.llmProvider ?? 'unset'}`})`,
  );
});
