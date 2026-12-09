import { pgTable, serial, text, timestamp } from 'drizzle-orm/pg-core';

// Definisikan tabel di sini, contoh:
//
// export const users = pgTable('users', {
// 	id: serial('id').primaryKey(),
// 	name: text('name').notNull(),
// 	createdAt: timestamp('created_at').defaultNow().notNull()
// });
//
// Setelah edit schema, jalankan: npx drizzle-kit push

export const reports = pgTable('reports', {
	id: serial('id').primaryKey(),
	title: text('title').notNull(),
	description: text('description'),
	createdAt: timestamp('created_at').defaultNow().notNull()
});
