// Accès à l'API Claude (Anthropic), réservé au serveur. La clé vient de ANTHROPIC_API_KEY (Railway → Variables) et ne quitte jamais le serveur.
// Sans clé, l'assistant et la génération mensuelle des astuces sont simplement désactivés : le site continue de fonctionner.

const URL_API = (process.env.ANTHROPIC_API_URL?.trim() || 'https://api.anthropic.com').replace(/\/+$/, '') + '/v1/messages';

export const iaActive = () => !!process.env.ANTHROPIC_API_KEY?.trim();
/** Modèle de l'assistant (rapide et économique). */
export const modeleAssistant = () => process.env.ANTHROPIC_MODEL?.trim() || 'claude-haiku-5-5';
/** Modèle qui écrit la série d'astuces du mois (une fois par mois : on peut viser la qualité). */
export const modeleAstuces = () => process.env.ANTHROPIC_MODEL_ASTUCES?.trim() || 'claude-sonnet-5-5';

export type BlocTexte = { type: 'text'; text: string };
export type BlocOutil = { type: 'tool_use'; id: string; name: string; input: Record<string, unknown> };
export type BlocResultat = { type: 'tool_result'; tool_use_id: string; content: string };
export type Bloc = BlocTexte | BlocOutil | BlocResultat;
export type MessageIa = { role: 'user' | 'assistant'; content: string | Bloc[] };
export type OutilIa = { name: string; description: string; input_schema: Record<string, unknown> };
export type ReponseIa = { content: (BlocTexte | BlocOutil)[]; stop_reason: string };

/** Un appel à l'API. Les erreurs ne contiennent jamais la clé ni le corps de la requête. */
export async function appelerClaude(p: { modele: string; systeme: string; messages: MessageIa[]; outils?: OutilIa[]; maxTokens: number; temperature?: number; delaiMs?: number }): Promise<ReponseIa> {
  const cle = process.env.ANTHROPIC_API_KEY?.trim();
  if (!cle) throw new Error('ia_inactive');
  const r = await fetch(URL_API, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': cle, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({ model: p.modele, max_tokens: p.maxTokens, system: p.systeme, messages: p.messages, ...(p.outils?.length ? { tools: p.outils } : {}), ...(p.temperature !== undefined ? { temperature: p.temperature } : {}) }),
    signal: AbortSignal.timeout(p.delaiMs ?? 30000)
  });
  if (!r.ok) throw new Error(`ia_http_${r.status}`);
  const d = await r.json() as ReponseIa;
  if (!Array.isArray(d.content)) throw new Error('ia_reponse_invalide');
  return d;
}
export const texteDe = (r: ReponseIa) => r.content.filter((b): b is BlocTexte => b.type === 'text').map(b => b.text).join('\n').trim();
