CREATE TABLE "design_systems" (
	"id" text PRIMARY KEY NOT NULL,
	"input" jsonb NOT NULL,
	"generator_major" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "design_systems_id_format" CHECK ("design_systems"."id" ~ '^[0-9a-f]{16}$')
);
