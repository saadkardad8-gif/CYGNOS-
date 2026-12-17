// Accès à l'IA, réservé au serveur. Deux fournisseurs possibles, au choix du bureau :
//  - Anthropic (payant à l'usage) : variable ANTHROPIC_API_KEY ;
//  - Google Gemini (palier gratuit, mais limites d'usage et données pouvant servir à améliorer les produits Google) : variable GEMINI_API_KEY.
// Les clés viennent des Variables de l'hébergeur et ne quittent jamais le serveur. Si les deux existent, Anthropic est utilisé.
// Sans clé, l'assistant et la génération mensuelle des astuces sont simplement désactivés : le site continue de fonctionner.

const URL_API = (process.env.ANTHROPIC_API_URL?.trim() || 'https://api.anthropic.com').replace(/\/+$/, '') + '/v1/messages';

const cleAnthropic = () => process.env.ANTHROPIC_API_KEY?.trim() || '';
const cleGemini = () => process.env.GEMINI_API_KEY?.trim() || '';
const fournisseur = (): 'anthropic' | 'gemini' | null => cleAnthropic() ? 'anthropic' : cleGemini() ? 'gemini' : null;
const URL_GEMINI = (process.env.GEMINI_API_URL?.trim() || 'https://generativelanguage.googleapis.com').replace(/\/+$/, '') + '/v1beta/models/';

export const iaActive = () => fournisseur() !== null;
/** Modèle de l'assistant (rapide et économique). */
export const modeleAssistant = () => fournisseur() === 'gemini' ? (process.env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash-lite') : (process.env.ANTHROPIC_MODEL?.trim() || 'claude-haiku-5-5');
/** Modèle qui écrit la série d'astuces du mois (une fois par mois : on peut viser la qualité). */
export const modeleAstuces = () => fournisseur() === 'gemini' ? (process.env.GEMINI_MODEL_ASTUCES?.trim() || 'gemini-2.5-flash') : (process.env.ANTHROPIC_MODEL_ASTUCES?.trim() || 'claude-sonnet-5-5');

export type BlocTexte = { type: 'text'; text: string };
export type BlocOutil = { type: 'tool_use'; id: string; name: string; input: Record<string, unknown>; sig?: string };
export type BlocResultat = { type: 'tool_result'; tool_use_id: string; content: string };
export type Bloc = BlocTexte | BlocOutil | BlocResultat;
export type MessageIa = { role: 'user' | 'assistant'; content: string | Bloc[] };
export type OutilIa = { name: string; description: string; input_schema: Record<string, unknown> };
export type ReponseIa = { content: (BlocTexte | BlocOutil)[]; stop_reason: string };

type Params = { modele: string; systeme: string; messages: MessageIa[]; outils?: OutilIa[]; maxTokens: number; temperature?: number; delaiMs?: number };

/** Un appel à l'IA (Anthropic ou Gemini selon la clé présente). Les erreurs ne contiennent jamais la clé ni le corps de la requête. */
export async function appelerClaude(p: Params): Promise<ReponseIa> {
  const f = fournisseur();
  if (!f) throw new Error('ia_inactive');
  return f === 'gemini' ? appelerGemini(p, cleGemini()) : appelerAnthropic(p, cleAnthropic());
}

/** Schéma d'outil au dialecte Gemini (sous-ensemble d'OpenAPI : pas de additionalProperties). */
function schemaGemini(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(schemaGemini);
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).filter(([k]) => k !== 'additionalProperties').map(([k, x]) => [k, schemaGemini(x)]));
  return v;
}

async function appelerGemini(p: Params, cle: string): Promise<ReponseIa> {
  const nomParId = new Map<string, string>();
  const contents = p.messages.map(m => {
    if (typeof m.content === 'string') return { role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] };
    const parts = m.content.map(b => {
      if (b.type === 'text') return { text: b.text };
      if (b.type === 'tool_use') { nomParId.set(b.id, b.name); return { functionCall: { name: b.name, args: b.input }, ...(b.sig ? { thoughtSignature: b.sig } : {}) }; }
      let reponse: unknown; try { reponse = JSON.parse(b.content); } catch { reponse = { texte: b.content }; }
      return { functionResponse: { name: nomParId.get(b.tool_use_id) ?? 'outil', response: { resultat: reponse } } };
    });
    return { role: m.role === 'assistant' ? 'model' : 'user', parts };
  });
  const declarations = (p.outils ?? []).map(o => {
    const sch = schemaGemini(o.input_schema) as { properties?: Record<string, unknown> };
    return { name: o.name, description: o.description, ...(sch.properties && Object.keys(sch.properties).length ? { parameters: sch } : {}) };
  });
  const r = await fetch(`${URL_GEMINI}${encodeURIComponent(p.modele)}:generateContent`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': cle },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: p.systeme }] },
      contents,
      ...(declarations.length ? { tools: [{ functionDeclarations: declarations }] } : {}),
      generationConfig: { maxOutputTokens: p.maxTokens, ...(p.temperature !== undefined ? { temperature: p.temperature } : {}), ...(/2\.5/.test(p.modele) ? { thinkingConfig: { thinkingBudget: 0 } } : {}) }
    }),
    signal: AbortSignal.timeout(p.delaiMs ?? 30000)
  });
  if (!r.ok) throw new Error(`ia_http_${r.status}`);
  const d = await r.json() as { candidates?: { content?: { parts?: { text?: string; thought?: boolean; thoughtSignature?: string; functionCall?: { name: string; args?: Record<string, unknown> } }[] } }[] };
  const parts = d.candidates?.[0]?.content?.parts;
  if (!Array.isArray(parts)) throw new Error('ia_reponse_invalide');
  const content: (BlocTexte | BlocOutil)[] = [];
  parts.forEach((x, i) => {
    if (x.functionCall) content.push({ type: 'tool_use', id: `appel_${i}_${x.functionCall.name}`, name: x.functionCall.name, input: x.functionCall.args ?? {}, ...(x.thoughtSignature ? { sig: x.thoughtSignature } : {}) });
    else if (typeof x.text === 'string' && !x.thought) content.push({ type: 'text', text: x.text });
  });
  return { content, stop_reason: content.some(b => b.type === 'tool_use') ? 'tool_use' : 'end_turn' };
}

async function appelerAnthropic(p: Params, cle: string): Promise<ReponseIa> {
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
