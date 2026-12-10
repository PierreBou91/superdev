CREATE TABLE "recurring_expense" (
	"id" text PRIMARY KEY NOT NULL,
	"member_id" text NOT NULL,
	"amount_cents" integer NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"category_id" text DEFAULT 'other' NOT NULL,
	"interval_months" integer NOT NULL,
	"day_of_month" integer NOT NULL,
	"next_on" date NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"revision" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp NOT NULL,
	"updated_at" timestamp NOT NULL,
	CONSTRAINT "recurring_expense_amount_positive" CHECK ("recurring_expense"."amount_cents" > 0),
	CONSTRAINT "recurring_expense_interval_positive" CHECK ("recurring_expense"."interval_months" > 0),
	CONSTRAINT "recurring_expense_day_valid" CHECK ("recurring_expense"."day_of_month" BETWEEN 1 AND 31)
);
--> statement-breakpoint
ALTER TABLE "transaction" ADD COLUMN "recurring_expense_id" text;--> statement-breakpoint
ALTER TABLE "transaction" ADD COLUMN "recurring_due_on" date;--> statement-breakpoint
ALTER TABLE "recurring_expense" ADD CONSTRAINT "recurring_expense_member_id_user_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recurring_expense" ADD CONSTRAINT "recurring_expense_category_id_category_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."category"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transaction" ADD CONSTRAINT "transaction_recurring_expense_id_recurring_expense_id_fk" FOREIGN KEY ("recurring_expense_id") REFERENCES "public"."recurring_expense"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "transaction_recurring_occurrence_idx" ON "transaction" USING btree ("recurring_expense_id","recurring_due_on");