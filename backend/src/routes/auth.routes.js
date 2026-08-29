import { Router } from "express";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import { protect } from "../middleware/auth.js";

const router = Router();

const sign = (user) =>
  jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES || "7d",
  });

const shape = (u) => ({
  id: u._id,
  name: u.name,
  email: u.email,
  role: u.role,
});
router.post("/register", async (req, res, next) => {
  try {
    const { name, email, password, role } = req.body;
    if (!name || !email || !password)
      return res
        .status(400)
        .json({ message: "Name, email and password are required" });
    if (password.length < 8)
      return res.status(400).json({ message: "Use at least 8 characters" });
    if (role && !["user", "admin"].includes(role))
      return res.status(400).json({ message: "Role must be user or admin" });

    if (await User.findOne({ email: email.toLowerCase() }))
      return res
        .status(409)
        .json({ message: "That email is already registered" });

    const first = (await User.countDocuments()) === 0;
    const user = await User.create({
      name,
      email,
      password,
      role: first ? "admin" : role || "user",
    });

    res.status(201).json({ token: sign(user), user: shape(user) });
  } catch (err) {
    next(err);
  }
});

router.post("/login", async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({
      email: (email || "").toLowerCase(),
    }).select("+password");
    if (!user || !(await user.matches(password || "")))
      return res.status(401).json({ message: "Email or password is wrong" });

    res.json({ token: sign(user), user: shape(user) });
  } catch (err) {
    next(err);
  }
});

router.get("/me", protect, (req, res) => res.json({ user: shape(req.user) }));

export default router;
