ALTER TYPE "public"."proposal_change_kind" ADD VALUE 'link-task';--> statement-breakpoint
ALTER TYPE "public"."proposal_change_kind" ADD VALUE 'unlink-task';--> statement-breakpoint
CREATE TABLE "task_links" (
	"task_id" uuid PRIMARY KEY NOT NULL,
	"linked_task_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "task_links_not_self" CHECK ("task_links"."task_id" <> "task_links"."linked_task_id")
);
--> statement-breakpoint
ALTER TABLE "task_links" ADD CONSTRAINT "task_links_task_id_tasks_id_fk" FOREIGN KEY ("task_id") REFERENCES "public"."tasks"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task_links" ADD CONSTRAINT "task_links_linked_task_id_tasks_id_fk" FOREIGN KEY ("linked_task_id") REFERENCES "public"."tasks"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "task_links_linked_task_id_key" ON "task_links" USING btree ("linked_task_id");