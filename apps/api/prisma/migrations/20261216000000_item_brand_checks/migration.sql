-- A brand of an item keeps the names of its fields still to check on the shelf ("code,color"), empty for none, as every
-- brand from before has.

-- AlterTable
ALTER TABLE "ItemBrand" ADD COLUMN "checkFields" TEXT NOT NULL DEFAULT '';
