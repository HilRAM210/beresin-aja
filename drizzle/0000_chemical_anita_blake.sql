CREATE TYPE "public"."auto_verify_decision" AS ENUM('approved', 'manipulated');--> statement-breakpoint
CREATE TYPE "public"."bracket" AS ENUM('ringan', 'sedang', 'berat');--> statement-breakpoint
CREATE TYPE "public"."ledger_role" AS ENUM('reporter', 'cleaner', 'verifier', 'redemption');--> statement-breakpoint
CREATE TYPE "public"."ledger_state" AS ENUM('pending', 'available', 'revoked');--> statement-breakpoint
CREATE TYPE "public"."photo_stage" AS ENUM('before_reporter', 'before_cleaner', 'after');--> statement-breakpoint
CREATE TYPE "public"."relation_type" AS ENUM('duplicate', 'recurrence');--> statement-breakpoint
CREATE TYPE "public"."report_status" AS ENUM('reported', 'valid', 'claimed', 'cleaned', 'overdue_verification', 'verified_clean', 'rejected_after', 'invalid', 'expired');--> statement-breakpoint
CREATE TYPE "public"."user_role" AS ENUM('user', 'petugas', 'admin');--> statement-breakpoint
CREATE TYPE "public"."verification_result" AS ENUM('clean', 'rejected_after');--> statement-breakpoint
CREATE TYPE "public"."voucher_code_state" AS ENUM('tersedia', 'tertukar', 'expired', 'disabled');--> statement-breakpoint
CREATE TABLE "app_config" (
	"key" text PRIMARY KEY NOT NULL,
	"value" jsonb NOT NULL,
	"updated_by" integer,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "audit_log" (
	"id" serial PRIMARY KEY NOT NULL,
	"actor_id" integer,
	"action" text NOT NULL,
	"entity" text NOT NULL,
	"entity_id" text,
	"before" jsonb,
	"after" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "auto_verify_audits" (
	"id" serial PRIMARY KEY NOT NULL,
	"report_id" integer NOT NULL,
	"admin_id" integer,
	"decision" "auto_verify_decision" NOT NULL,
	"note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "point_ledger" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"report_id" integer,
	"role" "ledger_role" NOT NULL,
	"points" integer NOT NULL,
	"state" "ledger_state" DEFAULT 'pending' NOT NULL,
	"reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"resolved_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "redemptions" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"voucher_id" integer NOT NULL,
	"voucher_code_id" integer NOT NULL,
	"points_spent" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "report_photos" (
	"id" serial PRIMARY KEY NOT NULL,
	"report_id" integer NOT NULL,
	"stage" "photo_stage" NOT NULL,
	"r2_key" text NOT NULL,
	"mime_type" text,
	"size_bytes" integer,
	"lat" double precision,
	"lng" double precision,
	"captured_at" timestamp with time zone NOT NULL,
	"exif_lat" double precision,
	"exif_lng" double precision,
	"is_hidden" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "reports" (
	"id" serial PRIMARY KEY NOT NULL,
	"reporter_id" integer NOT NULL,
	"title" text NOT NULL,
	"description" text,
	"status" "report_status" DEFAULT 'reported' NOT NULL,
	"lat" double precision NOT NULL,
	"lng" double precision NOT NULL,
	"place_label" text,
	"bracket_ai" "bracket",
	"bracket_cleaner" "bracket",
	"bracket_final" "bracket",
	"confidence" real,
	"needs_manual_bracket" boolean DEFAULT false NOT NULL,
	"claimed_by" integer,
	"claimed_at" timestamp with time zone,
	"claimed_expires_at" timestamp with time zone,
	"cleaned_at" timestamp with time zone,
	"verification_due_at" timestamp with time zone,
	"overdue_at" timestamp with time zone,
	"verified_by" integer,
	"verified_at" timestamp with time zone,
	"auto_verified" boolean DEFAULT false NOT NULL,
	"triaged_by" integer,
	"triaged_at" timestamp with time zone,
	"sla_deadline" timestamp with time zone,
	"duplicate_of_id" integer,
	"related_report_id" integer,
	"relation_type" "relation_type",
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sessions" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" serial PRIMARY KEY NOT NULL,
	"email" text NOT NULL,
	"name" text NOT NULL,
	"password_hash" text,
	"google_sub" text,
	"role" "user_role" DEFAULT 'user' NOT NULL,
	"reputation" integer DEFAULT 50 NOT NULL,
	"area" text,
	"is_blocked" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "verifications" (
	"id" serial PRIMARY KEY NOT NULL,
	"report_id" integer NOT NULL,
	"verifier_id" integer NOT NULL,
	"result" "verification_result" NOT NULL,
	"bracket_final" "bracket",
	"verifier_lat" double precision,
	"verifier_lng" double precision,
	"auto_verified" boolean DEFAULT false NOT NULL,
	"note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "voucher_codes" (
	"id" serial PRIMARY KEY NOT NULL,
	"voucher_id" integer NOT NULL,
	"code" text NOT NULL,
	"state" "voucher_code_state" DEFAULT 'tersedia' NOT NULL,
	"redeemed_by" integer,
	"redeemed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "vouchers" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"kind" text NOT NULL,
	"point_cost" integer NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "app_config" ADD CONSTRAINT "app_config_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audit_log" ADD CONSTRAINT "audit_log_actor_id_users_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "auto_verify_audits" ADD CONSTRAINT "auto_verify_audits_report_id_reports_id_fk" FOREIGN KEY ("report_id") REFERENCES "public"."reports"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "auto_verify_audits" ADD CONSTRAINT "auto_verify_audits_admin_id_users_id_fk" FOREIGN KEY ("admin_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "point_ledger" ADD CONSTRAINT "point_ledger_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "point_ledger" ADD CONSTRAINT "point_ledger_report_id_reports_id_fk" FOREIGN KEY ("report_id") REFERENCES "public"."reports"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "redemptions" ADD CONSTRAINT "redemptions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "redemptions" ADD CONSTRAINT "redemptions_voucher_id_vouchers_id_fk" FOREIGN KEY ("voucher_id") REFERENCES "public"."vouchers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "redemptions" ADD CONSTRAINT "redemptions_voucher_code_id_voucher_codes_id_fk" FOREIGN KEY ("voucher_code_id") REFERENCES "public"."voucher_codes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "report_photos" ADD CONSTRAINT "report_photos_report_id_reports_id_fk" FOREIGN KEY ("report_id") REFERENCES "public"."reports"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reports" ADD CONSTRAINT "reports_reporter_id_users_id_fk" FOREIGN KEY ("reporter_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reports" ADD CONSTRAINT "reports_claimed_by_users_id_fk" FOREIGN KEY ("claimed_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reports" ADD CONSTRAINT "reports_verified_by_users_id_fk" FOREIGN KEY ("verified_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reports" ADD CONSTRAINT "reports_triaged_by_users_id_fk" FOREIGN KEY ("triaged_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "verifications" ADD CONSTRAINT "verifications_report_id_reports_id_fk" FOREIGN KEY ("report_id") REFERENCES "public"."reports"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "verifications" ADD CONSTRAINT "verifications_verifier_id_users_id_fk" FOREIGN KEY ("verifier_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "voucher_codes" ADD CONSTRAINT "voucher_codes_voucher_id_vouchers_id_fk" FOREIGN KEY ("voucher_id") REFERENCES "public"."vouchers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "voucher_codes" ADD CONSTRAINT "voucher_codes_redeemed_by_users_id_fk" FOREIGN KEY ("redeemed_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "audit_log_created_at_idx" ON "audit_log" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "audit_log_actor_id_idx" ON "audit_log" USING btree ("actor_id");--> statement-breakpoint
CREATE INDEX "audit_log_action_idx" ON "audit_log" USING btree ("action");--> statement-breakpoint
CREATE UNIQUE INDEX "auto_verify_audits_report_id_unique" ON "auto_verify_audits" USING btree ("report_id");--> statement-breakpoint
CREATE INDEX "point_ledger_user_id_state_idx" ON "point_ledger" USING btree ("user_id","state");--> statement-breakpoint
CREATE INDEX "point_ledger_report_id_idx" ON "point_ledger" USING btree ("report_id");--> statement-breakpoint
CREATE UNIQUE INDEX "redemptions_voucher_code_id_unique" ON "redemptions" USING btree ("voucher_code_id");--> statement-breakpoint
CREATE INDEX "redemptions_user_id_idx" ON "redemptions" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "report_photos_report_id_idx" ON "report_photos" USING btree ("report_id");--> statement-breakpoint
CREATE INDEX "report_photos_report_id_stage_idx" ON "report_photos" USING btree ("report_id","stage");--> statement-breakpoint
CREATE INDEX "reports_status_idx" ON "reports" USING btree ("status");--> statement-breakpoint
CREATE INDEX "reports_status_sla_deadline_idx" ON "reports" USING btree ("status","sla_deadline");--> statement-breakpoint
CREATE INDEX "reports_status_claimed_expires_at_idx" ON "reports" USING btree ("status","claimed_expires_at");--> statement-breakpoint
CREATE INDEX "reports_status_overdue_at_idx" ON "reports" USING btree ("status","overdue_at");--> statement-breakpoint
CREATE INDEX "reports_lat_lng_idx" ON "reports" USING btree ("lat","lng");--> statement-breakpoint
CREATE INDEX "reports_reporter_id_idx" ON "reports" USING btree ("reporter_id");--> statement-breakpoint
CREATE INDEX "reports_claimed_by_idx" ON "reports" USING btree ("claimed_by");--> statement-breakpoint
CREATE INDEX "sessions_user_id_idx" ON "sessions" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "users_email_unique" ON "users" USING btree ("email");--> statement-breakpoint
CREATE UNIQUE INDEX "users_google_sub_unique" ON "users" USING btree ("google_sub");--> statement-breakpoint
CREATE INDEX "verifications_report_id_idx" ON "verifications" USING btree ("report_id");--> statement-breakpoint
CREATE INDEX "verifications_verifier_id_idx" ON "verifications" USING btree ("verifier_id");--> statement-breakpoint
CREATE UNIQUE INDEX "voucher_codes_code_unique" ON "voucher_codes" USING btree ("code");--> statement-breakpoint
CREATE INDEX "voucher_codes_voucher_id_state_idx" ON "voucher_codes" USING btree ("voucher_id","state");