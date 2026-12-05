import { Router } from "express";
import { store } from "../store.js";

const router = Router();

router.get("/", (req, res) => {
  store.applySla();
  res.json({ cases: store.publicAll() });
});

// Demo helper: pretend 48 hours passed, then return the updated feed.
router.post("/simulate/skip-48h", (req, res) => {
  const escalated = store.skip48h();
  res.json({ escalated, cases: store.publicAll() });
});

router.patch("/:code", (req, res) => {
  const updated = store.update(req.params.code, req.body || {});
  if (!updated) return res.status(404).json({ error: "not_found" });
  return res.json({ case: store.publicOne(updated.code) });
});

router.post("/:code/retaliation", (req, res) => {
  const updated = store.update(req.params.code, { retaliation: true });
  if (!updated) return res.status(404).json({ error: "not_found" });
  return res.json({ case: store.publicOne(updated.code) });
});

export default router;
