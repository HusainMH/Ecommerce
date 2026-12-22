-- Payments assignment: a price list the server reads, a locked payment state machine on each ad
-- ("booking"), an audit log of every status change, and live updates for the badges.

-- AlterTable
ALTER TABLE "Ad" ADD COLUMN     "company" TEXT,
ADD COLUMN     "paymentStartedAt" TIMESTAMP(3),
ADD COLUMN     "paymentStatus" TEXT NOT NULL DEFAULT 'pending',
ADD COLUMN     "planId" TEXT;

-- AlterTable
ALTER TABLE "Payment" ADD COLUMN     "tapUrl" TEXT;

-- CreateTable
CREATE TABLE "AdPlan" (
    "id" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "days" INTEGER NOT NULL,
    "priceFils" INTEGER NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "AdPlan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PaymentStatusLog" (
    "id" BIGSERIAL NOT NULL,
    "adId" TEXT NOT NULL,
    "fromStatus" TEXT,
    "toStatus" TEXT NOT NULL,
    "changedBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PaymentStatusLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PaymentStatusLog_adId_idx" ON "PaymentStatusLog"("adId");

-- CreateIndex
CREATE INDEX "Ad_paymentStatus_idx" ON "Ad"("paymentStatus");

-- AddForeignKey
ALTER TABLE "Ad" ADD CONSTRAINT "Ad_planId_fkey" FOREIGN KEY ("planId") REFERENCES "AdPlan"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Only the five states are allowed.
ALTER TABLE "Ad" ADD CONSTRAINT "Ad_paymentStatus_check"
  CHECK ("paymentStatus" IN ('pending', 'awaiting_payment', 'paid', 'failed', 'expired'));
ALTER TABLE "AdPlan" ADD CONSTRAINT "AdPlan_priceFils_check" CHECK ("priceFils" >= 100);

-- The price list ("services"). Change prices here, never in the browser.
INSERT INTO "AdPlan" ("id", "label", "days", "priceFils", "sortOrder") VALUES
  ('week', '1 week', 7, 5000, 1),
  ('month', '30 days', 30, 15000, 2);
ALTER TABLE "AdPlan" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read ad plans" ON "AdPlan" FOR SELECT TO anon, authenticated USING (true);

-- Existing data: the review status "awaiting_payment" is now "unpaid"; ads already paid are "paid".
UPDATE "Ad" SET "status" = 'unpaid' WHERE "status" = 'awaiting_payment';
UPDATE "Ad" SET "planId" = CASE "planDays" WHEN 7 THEN 'week' WHEN 30 THEN 'month' END WHERE "ownerId" IS NOT NULL;
UPDATE "Ad" a SET "paymentStatus" = 'paid'
  WHERE EXISTS (SELECT 1 FROM "Payment" p WHERE p."adId" = a."id" AND p."status" = 'CAPTURED');

-- Audit log and payment status are server-only.
ALTER TABLE "PaymentStatusLog" ENABLE ROW LEVEL SECURITY;

-- Column lock, layer 1: browser roles get no write access to ads at all (the app writes through the server).
REVOKE INSERT, UPDATE, DELETE ON "Ad" FROM anon, authenticated;

-- Column lock, layer 2: whoever connects (even the database owner), only the service role
-- (the payment edge functions) may change paymentStatus. New ads always start as 'pending'.
-- Every change is written to the audit log.
CREATE OR REPLACE FUNCTION public.guard_ad_payment_status() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF current_user <> 'service_role' THEN
      NEW."paymentStatus" := 'pending';
      NEW."paymentStartedAt" := NULL;
    END IF;
    INSERT INTO public."PaymentStatusLog" ("adId", "fromStatus", "toStatus", "changedBy")
      VALUES (NEW."id", NULL, NEW."paymentStatus", current_user);
    RETURN NEW;
  END IF;

  IF (NEW."paymentStatus" IS DISTINCT FROM OLD."paymentStatus"
      OR NEW."paymentStartedAt" IS DISTINCT FROM OLD."paymentStartedAt")
     AND current_user <> 'service_role' THEN
    RAISE EXCEPTION 'paymentStatus can only be changed by the payment edge functions'
      USING ERRCODE = '42501';
  END IF;

  IF NEW."paymentStatus" IS DISTINCT FROM OLD."paymentStatus" THEN
    INSERT INTO public."PaymentStatusLog" ("adId", "fromStatus", "toStatus", "changedBy")
      VALUES (NEW."id", OLD."paymentStatus", NEW."paymentStatus", current_user);
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER "Ad_guard_payment_status"
  BEFORE INSERT OR UPDATE ON "Ad"
  FOR EACH ROW EXECUTE FUNCTION public.guard_ad_payment_status();

-- Live updates (Realtime respects RLS): advertisers see their own ads, the admin sees all.
CREATE OR REPLACE FUNCTION public.is_admin() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1 FROM public."Profile" WHERE "userId" = (SELECT auth.uid()) AND "role" = 'admin'
  );
$$;
REVOKE EXECUTE ON FUNCTION public.is_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;

CREATE POLICY "Advertisers see their own ads" ON "Ad" FOR SELECT TO authenticated
  USING ("ownerId" = (SELECT auth.uid()));
CREATE POLICY "Admin sees all ads" ON "Ad" FOR SELECT TO authenticated
  USING ((SELECT public.is_admin()));

ALTER PUBLICATION supabase_realtime ADD TABLE "Ad";
