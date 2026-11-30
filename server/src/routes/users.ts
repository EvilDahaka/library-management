
import { Router } from "express";
import bcrypt from "bcryptjs";
import { db } from "../prisma/db.js";
import { requireRole } from "../middleware/auth.js";

const router = Router();

// Усі маршрути доступні лише адміністратору
router.use(requireRole("ADMIN"));

// Отримати список користувачів
router.get("/", async (_req, res) => {
  try {
    const users = await db.orm.public.User.all();

    const safeUsers = users.map((user) => ({
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      role: user.role,
      createdAt: user.createdAt,
    }));

    res.json(safeUsers);
  } catch (error) {
    console.error(error);
    res.status(500).json({
      message: "Не вдалося отримати список користувачів",
    });
  }
});

// Створити обліковий запис бібліотекаря
router.post("/", async (req, res) => {
  try {
    const { fullName, email, password } = req.body;

    if (
      typeof fullName !== "string" ||
      !fullName.trim() ||
      typeof email !== "string" ||
      !email.trim() ||
      typeof password !== "string" ||
      password.length < 8
    ) {
      res.status(400).json({
        message: "Вкажіть ПІБ, email та пароль не менше 8 символів",
      });
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();

    const existingUser = await db.orm.public.User
      .where({ email: normalizedEmail })
      .first();

    if (existingUser) {
      res.status(409).json({
        message: "Користувач із таким email вже існує",
      });
      return;
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const user = await db.orm.public.User.create({
      fullName: fullName.trim(),
      email: normalizedEmail,
      passwordHash,
      role: "LIBRARIAN",
    });

    res.status(201).json({
      message: "Обліковий запис бібліотекаря створено",
      user: {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        role: user.role,
        createdAt: user.createdAt,
      },
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      message: "Не вдалося створити обліковий запис бібліотекаря",
    });
  }
});

// Змінити роль користувача
router.put("/:id/role", async (req, res) => {
  try {
    const userId = Number(req.params.id);
    const { role } = req.body;

    if (!Number.isInteger(userId) || userId <= 0) {
      res.status(400).json({
        message: "Некоректний ідентифікатор користувача",
      });
      return;
    }

    if (role !== "ADMIN" && role !== "LIBRARIAN") {
      res.status(400).json({
        message: "Некоректна роль користувача",
      });
      return;
    }

    const targetUser = await db.orm.public.User
      .where({ id: userId })
      .first();

    if (!targetUser) {
      res.status(404).json({
        message: "Користувача не знайдено",
      });
      return;
    }

    // Не дозволяємо позбавити прав останнього адміністратора
    if (targetUser.role === "ADMIN" && role === "LIBRARIAN") {
      const users = await db.orm.public.User.all();
      const adminCount = users.filter(
        (user) => user.role === "ADMIN",
      ).length;

      if (adminCount <= 1) {
        res.status(400).json({
          message: "Не можна змінити роль останнього адміністратора",
        });
        return;
      }
    }

    await db.orm.public.User
      .where({ id: userId })
      .update({ role });

    res.json({
      message: "Роль користувача успішно змінено",
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      message: "Не вдалося змінити роль користувача",
    });
  }
});

export default router;
