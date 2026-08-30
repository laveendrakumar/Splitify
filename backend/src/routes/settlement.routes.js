import { Router } from "express";
import Settlement from "../models/Settlement.js";
import Expense from "../models/Expense.js";
import Group from "../models/Group.js";
import { protect } from "../middleware/auth.js";
import { netBalances, simplify } from "../services/balance.js";

const router = Router();

router.get("/suggestions", protect, async (req, res, next) => {
  try {
    const groups = await Group.find({ members: req.user._id }).select("_id");
    const ids = groups.map((g) => g._id);

    const mine = [{ from: req.user._id }, { to: req.user._id }];

    const [expenses, settlements] = await Promise.all([
      Expense.find({ group: { $in: ids } }),
      Settlement.find({
        $or: [
          { group: { $in: ids } },
          { group: null, $or: mine },
          { group: { $exists: false }, $or: mine },
        ],
      }),
    ]);

    const net = netBalances(expenses, settlements);
    const transfers = simplify(net);
    const me = String(req.user._id);

    res.json({
      balance: net.get(me) || 0,
      youPay: transfers.filter((t) => t.from === me),
      youReceive: transfers.filter((t) => t.to === me),
    });
  } catch (err) {
    next(err);
  }
});

router.get("/", protect, async (req, res, next) => {
  try {
    const filter =
      req.user.role === "admin"
        ? {}
        : { $or: [{ from: req.user._id }, { to: req.user._id }] };

    const settlements = await Settlement.find(filter)
      .populate("from", "name")
      .populate("to", "name")
      .sort("-createdAt")
      .limit(100);

    res.json(settlements);
  } catch (err) {
    next(err);
  }
});

router.post("/", protect, async (req, res, next) => {
  try {
    const { to, amount, group, method = "cash" } = req.body;
    if (!to || !amount)
      return res.status(400).json({ message: "Pick a person and an amount" });
    if (amount < 1)
      return res.status(400).json({ message: "Amount must be at least 1" });
    if (String(to) === String(req.user._id))
      return res
        .status(400)
        .json({ message: "You cannot settle with yourself" });

    const settlement = await Settlement.create({
      from: req.user._id,
      to,
      amount: Math.round(amount),
      group,
      method,
      status: "paid",
    });

    const groups = await Group.find({ members: req.user._id }).select("_id");
    const ids = groups.map((g) => g._id);
    const mine = [{ from: req.user._id }, { to: req.user._id }];

    const [expenses, all] = await Promise.all([
      Expense.find({ group: { $in: ids } }),
      Settlement.find({
        $or: [
          { group: { $in: ids } },
          { group: null, $or: mine },
          { group: { $exists: false }, $or: mine },
        ],
      }),
    ]);

    const net = netBalances(expenses, all);

    res.status(201).json({
      settlement: await settlement.populate("to", "name"),
      balance: net.get(String(req.user._id)) || 0,
      cleared: (net.get(String(to)) || 0) === 0,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
