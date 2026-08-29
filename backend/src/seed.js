import "dotenv/config";
import mongoose from "mongoose";
import connectDB from "./config/db.js";
import User from "./models/User.js";
import Group from "./models/Group.js";
import Expense from "./models/Expense.js";
import { buildShares } from "./services/split.js";

const people = [
  {
    name: "Kiran Mehta",
    email: "kiran@demo.com",
    password: "demo1234",
    role: "admin",
  },
  {
    name: "Arun Sharma",
    email: "arun@demo.com",
    password: "demo1234",
    role: "user",
  },
  {
    name: "Priya Reddy",
    email: "priya@demo.com",
    password: "demo1234",
    role: "user",
  },
  {
    name: "Divya Nair",
    email: "divya@demo.com",
    password: "demo1234",
    role: "user",
  },
];

async function run() {
  await connectDB();
  await Promise.all([
    User.deleteMany(),
    Group.deleteMany(),
    Expense.deleteMany(),
  ]);

  const users = [];
  for (const p of people) users.push(await User.create(p));

  const [kiran, arun, priya, divya] = users;

  const goa = await Group.create({
    name: "Goa trip",
    icon: "beach",
    members: users.map((u) => u._id),
    createdBy: arun._id,
  });

  const roomies = await Group.create({
    name: "Roomies",
    icon: "home",
    members: [arun._id, priya._id, kiran._id],
    createdBy: priya._id,
  });

  const add = async (group, description, amount, paidBy, splitMode, members) =>
    Expense.create({
      group: group._id,
      description,
      amount,
      paidBy: paidBy._id,
      splitMode,
      shares: buildShares(splitMode, amount, members),
      createdBy: paidBy._id,
    });

  await add(
    goa,
    "Beach resort, 2 nights",
    18000,
    priya,
    "equal",
    users.map((u) => ({ user: u._id })),
  );
  await add(goa, "Dinner at Barbeque Nation", 2400, priya, "ratio", [
    { user: priya._id, ratio: 2 },
    { user: arun._id, ratio: 1 },
    { user: kiran._id, ratio: 1 },
  ]);
  await add(
    goa,
    "Cab to airport",
    1150,
    arun,
    "equal",
    users.map((u) => ({ user: u._id })),
  );
  await add(roomies, "Flat rent, August", 32000, priya, "percent", [
    { user: priya._id, percent: 40 },
    { user: arun._id, percent: 30 },
    { user: kiran._id, percent: 30 },
  ]);

  console.log(
    "Seeded. Sign in with kiran@demo.com (admin) or arun@demo.com, password demo1234",
  );
  await mongoose.disconnect();
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
