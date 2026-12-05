// Imprime en JSON el plan de locución del video: una entrada por frase, con el texto
// para el TTS y el segundo donde va su clip. Lo consume scripts/voiceover.py.
// Uso: npx vite-node scripts/vo-plan.ts > plan.json
import { voPlan } from '../src/video/timeline';

process.stdout.write(`${JSON.stringify(voPlan(), null, 2)}\n`);
