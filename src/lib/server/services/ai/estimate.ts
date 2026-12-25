import { AI_BASE_URL, AI_API_KEY, AI_MODEL } from '$app/env/private';
import type { Bracket } from '../points/calc';

/**
 * Klien AI vision provider-agnostic (OpenAI-compatible: POST {AI_BASE_URL}/chat/completions).
 * PRD §3: AI hanya estimasi bracket; gagal → bracket null + needs_manual_bracket, tidak memblokir alur.
 *
 * Env dibaca via `$app/env/private` (sama seperti db/storage) — `process.env` tidak terisi
 * oleh Vite dev, sehingga sebelumnya AI tidak pernah dipanggil.
 */

export interface AiEstimate {
	bracket: Bracket | null;
	confidence: number | null;
	estimatedKgRange: string | null;
	debrisTypes: string[];
	/** true = AI tidak dipanggil / gagal → pemanggil wajib menandai `needs_manual_bracket`. */
	failed: boolean;
}

const EMPTY_ESTIMATE: AiEstimate = {
	bracket: null,
	confidence: null,
	estimatedKgRange: null,
	debrisTypes: [],
	failed: true
};

const BRACKETS: readonly Bracket[] = ['ringan', 'sedang', 'berat'];

function isBracket(x: unknown): x is Bracket {
	return typeof x === 'string' && (BRACKETS as readonly string[]).includes(x);
}

interface AiPhoto {
	dataUrl: string;
}

function buildPrompt(): string {
	return [
		'Kamu menilai foto tumpukan sampah liar di ruang publik.',
		'Estimasi volume sampah dengan bracket ringan|sedang|berat dan confidence 0.0–1.0.',
		'Balas HANYA JSON valid tanpa markdown dengan bentuk:',
		'{"bracket":"ringan|sedang|berat","confidence":0.82,"estimatedKgRange":"~5-15 kg","debrisTypes":["plastik"]}',
		'Bracket: ringan = sampah ringan (<5 kg, bisa dibawa 1 tangan), sedang = 5-15 kg, berat = >15 kg.'
	].join('\n');
}

function parseJsonContent(content: unknown): Omit<AiEstimate, 'failed'> | null {
	if (typeof content !== 'string') return null;
	// Vision model kadang membungkus JSON dengan ```json ... ``` atau teks pengantar
	let text = content.trim();
	const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
	if (fence) text = fence[1].trim();
	const start = text.indexOf('{');
	const end = text.lastIndexOf('}');
	if (start === -1 || end === -1 || end <= start) return null;
	let parsed: any;
	try {
		parsed = JSON.parse(text.slice(start, end + 1));
	} catch {
		return null;
	}
	const bracket = isBracket(parsed.bracket) ? (parsed.bracket as Bracket) : null;
	const confidence =
		typeof parsed.confidence === 'number' && Number.isFinite(parsed.confidence)
			? Math.min(1, Math.max(0, parsed.confidence))
			: null;
	if (!bracket) return null;
	return {
		bracket,
		confidence,
		estimatedKgRange: typeof parsed.estimatedKgRange === 'string' ? parsed.estimatedKgRange : null,
		debrisTypes: Array.isArray(parsed.debrisTypes)
			? parsed.debrisTypes.filter((x: unknown): x is string => typeof x === 'string').slice(0, 10)
			: []
	};
}

async function callOnce(photos: AiPhoto[]): Promise<Omit<AiEstimate, 'failed'> | null> {
	const baseUrl = AI_BASE_URL?.trim();
	const apiKey = AI_API_KEY?.trim();
	const model = AI_MODEL?.trim();
	if (!baseUrl || !apiKey || !model) return null;

	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(), 30_000);
	try {
		const res = await fetch(`${baseUrl.replace(/\/+$/, '')}/chat/completions`, {
			method: 'POST',
			headers: {
				'content-type': 'application/json',
				authorization: `Bearer ${apiKey}`
			},
			body: JSON.stringify({
				model,
				temperature: 0,
				max_tokens: 300,
				messages: [
					{
						role: 'user',
						content: [
							{ type: 'text', text: buildPrompt() },
							...photos.map((p) => ({
								type: 'image_url',
								image_url: { url: p.dataUrl }
							}))
						]
					}
				]
			}),
			signal: controller.signal
		});
		if (!res.ok) return null;
		const json: any = await res.json();
		return parseJsonContent(json?.choices?.[0]?.message?.content);
	} catch {
		return null; // timeout / network error → pemanggil menandai needs_manual_bracket
	} finally {
		clearTimeout(timer);
	}
}

/**
 * Estimasi bracket dari 1..N foto (base64 data URL). Retry 1× sesuai PRD §3.
 * Tidak pernah melempar: gagal → `{ failed: true, bracket: null }`.
 */
export async function estimateBracket(photos: AiPhoto[]): Promise<AiEstimate> {
	if (photos.length === 0) return { ...EMPTY_ESTIMATE };
	try {
		const first = await callOnce(photos);
		if (first) return { ...first, failed: false };
		const second = await callOnce(photos);
		if (second) return { ...second, failed: false };
	} catch {
		// jatuh ke failed
	}
	return { ...EMPTY_ESTIMATE };
}
