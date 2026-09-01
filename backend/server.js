import "dotenv/config";
import express from "express";
import cors from "cors";
import connectDB from "./src/config/db.js";
import authRoutes from "./src/routes/auth.routes.js";
import userRoutes from "./src/routes/user.routes.js";
import groupRoutes from "./src/routes/group.routes.js";
import expenseRoutes from "./src/routes/expense.routes.js";
import settlementRoutes from "./src/routes/settlement.routes.js";
import paymentRoutes from "./src/routes/payment.routes.js";
import chatRoutes from "./src/routes/chat.routes.js";
import { notFound, errorHandler } from "./src/middleware/error.js";

const app = express();

app.use(
  cors({
    origin: process.env.CLIENT_URL?.split(",") ?? "*",
    credentials: true,
  }),
);
app.use(express.json());

app.get("/api/health", (req, res) =>
  res.json({ ok: true, time: new Date().toISOString() }),
);

app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/groups", groupRoutes);
app.use("/api/expenses", expenseRoutes);
app.use("/api/settlements", settlementRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/chat", chatRoutes);

app.use(notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 5000;

connectDB()
  .then(() => app.listen(PORT, () => console.log(`API listening on ${PORT}`)))
  .catch((err) => {
    console.error("Database connection failed:", err.message);
    process.exit(1);
  });
