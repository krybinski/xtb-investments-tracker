CREATE TYPE "public"."cash_operation_kind" AS ENUM('deposit', 'withdrawal', 'stock_purchase', 'stock_sell', 'dividend', 'interest', 'fee', 'tax', 'other');--> statement-breakpoint
CREATE TYPE "public"."import_status" AS ENUM('pending', 'confirmed', 'rejected');--> statement-breakpoint
CREATE TABLE "accounts" (
	"id" serial PRIMARY KEY NOT NULL,
	"xtb_account_no" text NOT NULL,
	"product" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "accounts_xtb_account_no_unique" UNIQUE("xtb_account_no")
);
--> statement-breakpoint
CREATE TABLE "cash_operations" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"account_id" integer NOT NULL,
	"import_id" uuid NOT NULL,
	"xtb_id" text NOT NULL,
	"raw_type" text NOT NULL,
	"kind" "cash_operation_kind" NOT NULL,
	"occurred_at" timestamp with time zone NOT NULL,
	"amount" numeric(18, 2) NOT NULL,
	"ticker" text,
	"instrument_name" text,
	"category" text,
	"position_id" text,
	"comment" text DEFAULT '' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "closed_positions" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"account_id" integer NOT NULL,
	"import_id" uuid NOT NULL,
	"position_id" text NOT NULL,
	"dedup_key" text NOT NULL,
	"ticker" text NOT NULL,
	"instrument_name" text NOT NULL,
	"category" text NOT NULL,
	"volume" numeric(20, 6) NOT NULL,
	"open_price" numeric(20, 6) NOT NULL,
	"close_price" numeric(20, 6) NOT NULL,
	"opened_at" timestamp with time zone NOT NULL,
	"closed_at" timestamp with time zone NOT NULL,
	"purchase_value" numeric(18, 2) NOT NULL,
	"sale_value" numeric(18, 2) NOT NULL,
	"gross_profit" numeric(18, 2) NOT NULL,
	"profit_loss" numeric(18, 2) NOT NULL,
	"commission" numeric(18, 2) DEFAULT '0' NOT NULL,
	"comment" text
);
--> statement-breakpoint
CREATE TABLE "imports" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"account_id" integer NOT NULL,
	"file_name" text NOT NULL,
	"file_sha256" text NOT NULL,
	"date_from" timestamp with time zone NOT NULL,
	"date_to" timestamp with time zone NOT NULL,
	"exported_at" timestamp with time zone NOT NULL,
	"open_value" numeric(18, 2) NOT NULL,
	"open_profit" numeric(18, 2) NOT NULL,
	"file_totals" jsonb DEFAULT '{"cashTotal":null,"closedTotal":null}'::jsonb NOT NULL,
	"status" "import_status" DEFAULT 'pending' NOT NULL,
	"staged" jsonb,
	"summary" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"decided_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "open_positions" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"account_id" integer NOT NULL,
	"import_id" uuid NOT NULL,
	"position_id" text NOT NULL,
	"ticker" text NOT NULL,
	"instrument_name" text NOT NULL,
	"category" text NOT NULL,
	"volume" numeric(20, 6) NOT NULL,
	"value" numeric(18, 2) NOT NULL,
	"net_profit" numeric(18, 2) NOT NULL,
	"open_price" numeric(20, 6) NOT NULL,
	"current_price" numeric(20, 6) NOT NULL,
	"opened_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
ALTER TABLE "cash_operations" ADD CONSTRAINT "cash_operations_account_id_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cash_operations" ADD CONSTRAINT "cash_operations_import_id_imports_id_fk" FOREIGN KEY ("import_id") REFERENCES "public"."imports"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "closed_positions" ADD CONSTRAINT "closed_positions_account_id_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "closed_positions" ADD CONSTRAINT "closed_positions_import_id_imports_id_fk" FOREIGN KEY ("import_id") REFERENCES "public"."imports"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "imports" ADD CONSTRAINT "imports_account_id_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "open_positions" ADD CONSTRAINT "open_positions_account_id_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "open_positions" ADD CONSTRAINT "open_positions_import_id_imports_id_fk" FOREIGN KEY ("import_id") REFERENCES "public"."imports"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "cash_operations_account_xtb_id_uq" ON "cash_operations" USING btree ("account_id","xtb_id");--> statement-breakpoint
CREATE INDEX "cash_operations_account_occurred_idx" ON "cash_operations" USING btree ("account_id","occurred_at");--> statement-breakpoint
CREATE INDEX "cash_operations_account_ticker_idx" ON "cash_operations" USING btree ("account_id","ticker");--> statement-breakpoint
CREATE UNIQUE INDEX "closed_positions_account_dedup_uq" ON "closed_positions" USING btree ("account_id","dedup_key");--> statement-breakpoint
CREATE INDEX "closed_positions_account_ticker_idx" ON "closed_positions" USING btree ("account_id","ticker");--> statement-breakpoint
CREATE INDEX "imports_account_status_exported_idx" ON "imports" USING btree ("account_id","status","exported_at");--> statement-breakpoint
CREATE INDEX "imports_file_sha256_idx" ON "imports" USING btree ("file_sha256");--> statement-breakpoint
CREATE INDEX "open_positions_import_idx" ON "open_positions" USING btree ("import_id");--> statement-breakpoint
CREATE INDEX "open_positions_account_ticker_idx" ON "open_positions" USING btree ("account_id","ticker");