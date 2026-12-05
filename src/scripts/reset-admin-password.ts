
import "dotenv/config";
import bcrypt from "bcryptjs";
import type { ResultSetHeader } from "mysql2";
import { authDb, closeAuthDb } from "../lib/auth-db";
import { authWritesAllowed } from "../lib/auth-config";

async function main() {
  if (!authWritesAllowed()) {
    throw new Error("Authentication writes are disabled");
  }

  const email = process.env.ADMIN_RESET_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_RESET_PASSWORD;

  if (!email || !password || password.length < 12) {
    throw new Error("Admin email and a password of at least 12 characters are required");
  }

  const db = authDb();

  try {
    const hash = await bcrypt.hash(password, 12);

    const [result] = await db.execute<ResultSetHeader>(
      `UPDATE app_users
       SET password_hash = ?
       WHERE email = ? AND role = 'admin'`,
      [hash, email]
    );

    if (result.affectedRows !== 1) {
      throw new Error("Admin account not found");
    }

    console.log("Admin password updated successfully");
  } finally {
    await closeAuthDb();
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
