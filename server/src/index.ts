import { createApp } from './app';
import { loadConfig } from './config';
import { getSchemes } from './eligibility/schemes';
import { assertLocales } from './lib/locales';
import { createLlm } from './llm';
import { warmUpPdf } from './pdf/render';

const config = loadConfig();
getSchemes(); // fail fast on invalid schemes.json
assertLocales(); // …and on missing locale files (PDF text)
const llm = createLlm(config, process.env.LLM_API_KEY?.trim());
const app = createApp(config, { llm });

app.listen(config.port, () => {
  console.log(
    `Haq Saathi listening on http://localhost:${config.port} (mode: ${llm ? `llm:${llm.name}/${llm.model}` : 'demo/mock'})`,
  );
  // On small hosting plans, start Chrome now so the first PDF isn't a 2-minute wait.
  if (process.env.PDF_WARMUP === 'true') setTimeout(() => void warmUpPdf(), 1500);
});
