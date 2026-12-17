-- Each expense and budget target belongs to one Supabase Auth user.

-- DropIndex
DROP INDEX "Expense_spentOn_idx";

-- AlterTable
ALTER TABLE "BudgetTarget" DROP CONSTRAINT "BudgetTarget_pkey",
ADD COLUMN     "userId" UUID NOT NULL,
ADD CONSTRAINT "BudgetTarget_pkey" PRIMARY KEY ("userId", "category");

-- AlterTable
ALTER TABLE "Expense" ADD COLUMN     "userId" UUID;

-- CreateIndex
CREATE INDEX "Expense_userId_spentOn_idx" ON "Expense"("userId", "spentOn");

-- Row Level Security: signed-in users can only see and change their own rows through the Supabase API.
-- (The website's server also filters every query by the signed-in user.)
CREATE POLICY "Users manage their own expenses" ON "Expense"
  FOR ALL TO authenticated
  USING ("userId" = (SELECT auth.uid()))
  WITH CHECK ("userId" = (SELECT auth.uid()));

CREATE POLICY "Users manage their own budget targets" ON "BudgetTarget"
  FOR ALL TO authenticated
  USING ("userId" = (SELECT auth.uid()))
  WITH CHECK ("userId" = (SELECT auth.uid()));
