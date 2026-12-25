import * as v from 'valibot';

/** Validasi input laporan (shared schema — sumber: docs/plans/01-role-user.md §3). */

export const bracktValidSchema = v.picklist(['ringan', 'sedang', 'berat']);

export const createReportSchema = v.object({
	title: v.pipe(
		v.string(),
		v.trim(),
		v.minLength(3, 'Judul minimal 3 karakter.'),
		v.maxLength(140, 'Judul maksimal 140 karakter.')
	),
	description: v.pipe(v.string(), v.trim(), v.maxLength(2000, 'Deskripsi maksimal 2000 karakter.')),
	lat: v.pipe(v.number('Koordinat tidak valid.'), v.minValue(-90), v.maxValue(90)),
	lng: v.pipe(v.number('Koordinat tidak valid.'), v.minValue(-180), v.maxValue(180)),
	placeLabel: v.pipe(v.string(), v.trim(), v.maxLength(160, 'Patokan lokasi maksimal 160 karakter.'))
});

export type CreateReportInput = v.InferOutput<typeof createReportSchema>;

export const verifyInputSchema = v.object({
	result: v.picklist(['clean', 'rejected_after']),
	bracketFinal: v.optional(v.nullable(bracktValidSchema)),
	note: v.optional(v.pipe(v.string(), v.trim(), v.maxLength(500)))
});

export const claimSchema = v.object({
	reportId: v.pipe(v.number(), v.integer(), v.minValue(1))
});

function firstIssue(result: { success: false; issues: ReadonlyArray<{ message?: string }> }): string {
	return result.issues.find((i) => i.message)?.message ?? 'Input tidak valid.';
}

/** safeParse + pesan error pertama yang ramah (bukan error mentah valibot). */
export function parseInput<S extends v.GenericSchema>(
	schema: S,
	input: unknown
): { ok: true; output: v.InferOutput<S> } | { ok: false; message: string } {
	const res = v.safeParse(schema, input);
	if (!res.success) return { ok: false, message: firstIssue(res as never) };
	return { ok: true, output: res.output };
}
