import { AwsClient, AwsV4Signer } from 'aws4fetch';
import {
	R2_ACCESS_KEY_ID,
	R2_BUCKET,
	R2_ENDPOINT,
	R2_SECRET_ACCESS_KEY
} from '$app/env/private';
import { DomainError } from '../../errors';

/**
 * Integrasi Cloudflare R2 (S3 API) via aws4fetch.
 * Bucket privat; baca via presigned GET (PRD §4.1).
 * Skema key: `reports/{reportId}/{stage}/{photoId}.{ext}`
 */
function client(): AwsClient {
	if (!R2_ENDPOINT || !R2_BUCKET || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY) {
		throw new DomainError('storage_not_configured', 'Konfigurasi R2 belum lengkap.', 500);
	}
	return new AwsClient({
		accessKeyId: R2_ACCESS_KEY_ID,
		secretAccessKey: R2_SECRET_ACCESS_KEY,
		service: 's3',
		region: 'auto'
	});
}

function objectUrl(key: string): string {
	const base = R2_ENDPOINT.replace(/\/+$/, '');
	return `${base}/${R2_BUCKET}/${key}`;
}

export async function putObject(key: string, body: BodyInit, contentType: string): Promise<void> {
	const res = await client().fetch(objectUrl(key), {
		method: 'PUT',
		body,
		headers: { 'content-type': contentType }
	});
	if (!res.ok) {
		throw new DomainError('storage_upload_failed', `Gagal mengunggah ke storage (${res.status}).`, 502);
	}
}

export async function getObject(key: string): Promise<Response> {
	const res = await client().fetch(objectUrl(key), { method: 'GET' });
	if (!res.ok) {
		throw new DomainError('storage_not_found', 'Objek tidak ditemukan di storage.', 404);
	}
	return res;
}

export async function deleteObject(key: string): Promise<void> {
	const res = await client().fetch(objectUrl(key), { method: 'DELETE' });
	if (!res.ok && res.status !== 404) {
		throw new DomainError('storage_delete_failed', 'Gagal menghapus objek storage.', 502);
	}
}

/** URL presigned berexpiry untuk menampilkan foto dari bucket privat.
 *  aws4fetch tidak punya opsi expiresIn → set `X-Amz-Expires` manual sebelum signing
 *  (service s3 + region auto khusus Cloudflare R2). */
export async function presignGet(key: string, expiresSec = 3600): Promise<string> {
	const url = new URL(objectUrl(key));
	url.searchParams.set('X-Amz-Expires', String(expiresSec));
	const signed = await new AwsV4Signer({
		url: url.toString(),
		accessKeyId: R2_ACCESS_KEY_ID,
		secretAccessKey: R2_SECRET_ACCESS_KEY,
		method: 'GET',
		signQuery: true,
		service: 's3',
		region: 'auto'
	}).sign();
	return signed.url.toString();
}
