import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { databaseUrl } from "../src/lib/database-url";

const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString: databaseUrl() }),
});

// Sample offers from made-up shops, so the discount finder has something to show.
// Replace them with a real deals feed; they are flagged isSample so the UI labels them.
const sampleOffers = [
  { title: "15% off your weekly shop", merchant: "Greenbasket Market", category: "Groceries", discount: "15% off", code: "FRESH15", featured: true },
  { title: "Free delivery on orders over $40", merchant: "Pantry Run", category: "Groceries", discount: "Free delivery" },
  { title: "2-for-1 main courses, Mon–Wed", merchant: "Copper Pot Bistro", category: "Dining out", discount: "2 for 1" },
  { title: "$5 off your first three orders", merchant: "Doorstep Eats", category: "Dining out", discount: "$5 off", code: "HUNGRY5" },
  { title: "Monthly transit pass, 10% cheaper", merchant: "CityLink Transit", category: "Transport", discount: "10% off" },
  { title: "Fuel rewards: 8¢ off per gallon", merchant: "Northway Fuel", category: "Transport", discount: "8¢/gal off" },
  { title: "Switch plans and save 20% for a year", merchant: "Brightline Energy", category: "Utilities", discount: "20% off", featured: true },
  { title: "Half-price internet for 6 months", merchant: "Swiftwave Broadband", category: "Utilities", discount: "50% off" },
  { title: "Free first gym month", merchant: "Pulse Fitness", category: "Health", discount: "1 month free" },
  { title: "25% off vitamins and supplements", merchant: "Wellspring Pharmacy", category: "Health", discount: "25% off", code: "WELL25" },
  { title: "Extra 30% off clearance", merchant: "Thread & Co.", category: "Shopping", discount: "30% off", featured: true },
  { title: "$10 off orders over $50", merchant: "Gadget Den", category: "Shopping", discount: "$10 off", code: "DEN10" },
  { title: "Two cinema tickets for $15", merchant: "Starlight Cinemas", category: "Entertainment", discount: "2 for $15" },
  { title: "3 months of streaming for $1", merchant: "Reelbox", category: "Entertainment", discount: "$1 for 3 mo" },
  { title: "Up to 35% off weekend getaways", merchant: "Wanderly Stays", category: "Travel", discount: "Up to 35% off" },
  { title: "Renters insurance 15% off", merchant: "Keystone Cover", category: "Housing", discount: "15% off" },
];

async function main() {
  await db.offer.deleteMany({ where: { isSample: true } });
  await db.offer.createMany({
    data: sampleOffers.map((o) => ({ featured: false, ...o, isSample: true })),
  });
  console.log(`Seeded ${sampleOffers.length} sample offers.`);
}

main().finally(() => db.$disconnect());
