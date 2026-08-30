import { Router } from "express";
import Group from "../models/Group.js";
import Expense from "../models/Expense.js";
import Settlement from "../models/Settlement.js";
import { protect } from "../middleware/auth.js";
import { netBalances, simplify } from "../services/balance.js";

const router = Router();

const canSee = (group, user) =>
  user.role === "admin" ||
  group.members.some((m) => String(m._id || m) === String(user._id));

router.get("/", protect, async (req, res, next) => {
  try {
    const filter = req.user.role === "admin" ? {} : { members: req.user._id };
    const groups = await Group.find(filter)
      .populate("members", "name email")
      .sort("-updatedAt");

    const withBalance = await Promise.all(
      groups.map(async (g) => {
        const [expenses, settlements] = await Promise.all([
          Expense.find({ group: g._id }),
          Settlement.find({
            $or: [
              { group: g._id },
              { group: null },
              { group: { $exists: false } },
            ],
          }),
        ]);
        const net = netBalances(expenses, settlements);
        return {
          id: g._id,
          name: g.name,
          icon: g.icon,
          members: g.members,
          yourBalance: net.get(String(req.user._id)) || 0,
        };
      }),
    );

    res.json(withBalance);
  } catch (err) {
    next(err);
  }
});

router.post("/", protect, async (req, res, next) => {
  try {
    const { name, icon, members = [] } = req.body;
    if (!name)
      return res.status(400).json({ message: "Give the group a name" });

    const unique = [...new Set([...members.map(String), String(req.user._id)])];
    const group = await Group.create({
      name,
      icon,
      members: unique,
      createdBy: req.user._id,
    });
    res.status(201).json(await group.populate("members", "name email"));
  } catch (err) {
    next(err);
  }
});

router.get("/:id", protect, async (req, res, next) => {
  try {
    const group = await Group.findById(req.params.id).populate(
      "members",
      "name email",
    );
    if (!group) return res.status(404).json({ message: "No such group" });
    if (!canSee(group, req.user))
      return res.status(403).json({ message: "You are not in this group" });

    const [expenses, settlements] = await Promise.all([
      Expense.find({ group: group._id })
        .populate("paidBy", "name")
        .populate("shares.user", "name")
        .sort("-date"),
      Settlement.find({
        $or: [
          { group: group._id },
          { group: null },
          { group: { $exists: false } },
        ],
      }),
    ]);

    const net = netBalances(expenses, settlements);
    const balances = group.members.map((m) => ({
      id: m._id,
      name: m.name,
      balance: net.get(String(m._id)) || 0,
    }));

    res.json({ group, expenses, balances, transfers: simplify(net) });
  } catch (err) {
    next(err);
  }
});

router.patch("/:id/members", protect, async (req, res, next) => {
  try {
    const group = await Group.findById(req.params.id);
    if (!group) return res.status(404).json({ message: "No such group" });
    if (!canSee(group, req.user))
      return res.status(403).json({ message: "You are not in this group" });

    const { add = [], remove = [] } = req.body;
    const set = new Set(group.members.map(String));
    add.forEach((id) => set.add(String(id)));
    remove.forEach((id) => set.delete(String(id)));

    group.members = [...set];
    await group.save();
    res.json(await group.populate("members", "name email"));
  } catch (err) {
    next(err);
  }
});

router.delete("/:id", protect, async (req, res, next) => {
  try {
    const group = await Group.findById(req.params.id);
    if (!group) return res.status(404).json({ message: "No such group" });
    if (
      req.user.role !== "admin" &&
      String(group.createdBy) !== String(req.user._id)
    )
      return res
        .status(403)
        .json({
          message: "Only the group creator or an admin can delete this",
        });

    await Expense.deleteMany({ group: group._id });
    await Settlement.deleteMany({ group: group._id });
    await group.deleteOne();
    res.json({ message: "Group deleted" });
  } catch (err) {
    next(err);
  }
});

export default router;
