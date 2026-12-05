import { Router } from "express";
import {
  checkPassword,
  issueToken,
  loginAllowed,
  recordFailure,
} from "../auth.js";

const router = Router();

router.post("/login", (req, res) => {
  const ip = req.ip || "unknown";

  if (!loginAllowed(ip)) {
    return res.status(429).json({ error: "too_many_attempts" });
  }

  const { password } = req.body || {};
  if (!checkPassword(password)) {
    recordFailure(ip);
    return res.status(401).json({ error: "invalid_password" });
  }

  return res.json({ token: issueToken() });
});

export default router;
