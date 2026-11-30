
import { Router, type Request, type Response } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { db } from "../prisma/db.js";
import { authMiddleware } from "../middleware/auth.js";

const router = Router();

function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;

  if (!secret) {
    throw new Error("JWT_SECRET не налаштовано у файлі .env");
  }

  return secret;
}

function createToken(user: {
  id: number;
  fullName: string;
  email: string;
  role: "ADMIN" | "LIBRARIAN";
}): string {
  return jwt.sign(
    {
      userId: user.id,
      fullName: user.fullName,
      email: user.email,
      role: user.role,
    },
    getJwtSecret(),
    { expiresIn: "1d" },
  );
}

// Перевірка, чи потрібно створити першого адміністратора
router.get("/status", async (_req: Request, res: Response) => {
  try {
    const users = await db.orm.public.User.all();

    res.json({
      setupRequired: users.length === 0,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      message: "Не вдалося перевірити стан системи",
    });
  }
});

// Первинне створення адміністратора
router.post("/setup", async (req: Request, res: Response) => {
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
        message: "Перевірте ПІБ, email та пароль (не менше 8 символів)",
      });
      return;
    }

    const users = await db.orm.public.User.all();

    if (users.length > 0) {
      res.status(403).json({
        message: "Адміністратора вже створено",
      });
      return;
    }

    const secret = getJwtSecret();
    const normalizedEmail = email.trim().toLowerCase();
    const passwordHash = await bcrypt.hash(password, 12);

    const user = await db.orm.public.User.create({
      fullName: fullName.trim(),
      email: normalizedEmail,
      passwordHash,
      role: "ADMIN",
    });

    const token = jwt.sign(
      {
        userId: user.id,
        fullName: user.fullName,
        email: user.email,
        role: user.role,
      },
      secret,
      { expiresIn: "1d" },
    );

    res.status(201).json({
      token,
      user: {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      message: "Не вдалося створити адміністратора",
    });
  }
});

// Самостійна реєстрація користувача
router.post("/register", async (req: Request, res: Response) => {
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
        message: "Вкажіть ПІБ, коректний email та пароль не менше 8 символів",
      });
      return;
    }

    const secret = getJwtSecret();
    const normalizedEmail = email.trim().toLowerCase();

    const existingUser = await db.orm.public.User
      .where({ email: normalizedEmail })
      .first();

    if (existingUser) {
      res.status(409).json({
        message: "Користувач із такою електронною поштою вже існує",
      });
      return;
    }

    const passwordHash = await bcrypt.hash(password, 12);

    // Роль завжди LIBRARIAN, незалежно від переданих клієнтом даних
    const user = await db.orm.public.User.create({
      fullName: fullName.trim(),
      email: normalizedEmail,
      passwordHash,
      role: "LIBRARIAN",
    });

    const token = jwt.sign(
      {
        userId: user.id,
        fullName: user.fullName,
        email: user.email,
        role: user.role,
      },
      secret,
      { expiresIn: "1d" },
    );

    res.status(201).json({
      message: "Реєстрація успішна",
      token,
      user: {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      message: "Не вдалося зареєструвати користувача",
    });
  }
});

// Вхід адміністратора або бібліотекаря
router.post("/login", async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;

    if (
      typeof email !== "string" ||
      !email.trim() ||
      typeof password !== "string" ||
      !password
    ) {
      res.status(400).json({
        message: "Вкажіть email та пароль",
      });
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();

    const user = await db.orm.public.User
      .where({ email: normalizedEmail })
      .first();

    if (!user) {
      res.status(401).json({
        message: "Неправильний email або пароль",
      });
      return;
    }

    const passwordMatches = await bcrypt.compare(
      password,
      user.passwordHash,
    );

    if (!passwordMatches) {
      res.status(401).json({
        message: "Неправильний email або пароль",
      });
      return;
    }

    const token = createToken({
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      role: user.role,
    });

    res.json({
      token,
      user: {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      message: "Помилка авторизації",
    });
  }
});

// Отримання даних поточного користувача
router.get(
  "/me",
  authMiddleware,
  async (req: Request, res: Response) => {
    res.json({
      user: req.user,
    });
  },
);

export default router;
