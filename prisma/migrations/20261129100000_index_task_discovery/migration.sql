-- Support the public discovery filters and stable page ordering.
CREATE INDEX "Task_status_publishedAt_id_idx"
  ON "Task" ("status", "publishedAt" DESC, "id" ASC);
CREATE INDEX "Task_status_budgetCents_publishedAt_id_idx"
  ON "Task" ("status", "budgetCents", "publishedAt" DESC, "id" ASC);
CREATE INDEX "Task_status_deadline_publishedAt_id_idx"
  ON "Task" ("status", "deadline", "publishedAt" DESC, "id" ASC);
