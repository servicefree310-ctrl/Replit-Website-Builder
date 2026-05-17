import { Router } from "express";
import { getAuth } from "@clerk/express";
import { db, projects } from "@workspace/db";
import { eq, and, desc } from "drizzle-orm";

const projectsRouter = Router();

const requireAuth = (req: any, res: any, next: any) => {
  const auth = getAuth(req);
  const userId = auth?.sessionClaims?.userId || auth?.userId;
  if (!userId) return res.status(401).json({ error: "Unauthorized" });
  req.userId = userId;
  next();
};

projectsRouter.get("/projects", requireAuth, async (req: any, res) => {
  try {
    const rows = await db
      .select({
        id: projects.id,
        name: projects.name,
        language: projects.language,
        createdAt: projects.createdAt,
        updatedAt: projects.updatedAt,
      })
      .from(projects)
      .where(eq(projects.userId, req.userId))
      .orderBy(desc(projects.updatedAt));
    res.json(rows);
  } catch (err) {
    req.log.error({ err }, "Failed to list projects");
    res.status(500).json({ error: "Failed to list projects" });
  }
});

projectsRouter.post("/projects", requireAuth, async (req: any, res) => {
  try {
    const { name, files, language } = req.body;
    const [row] = await db
      .insert(projects)
      .values({ userId: req.userId, name: name || "Untitled Project", files: files || {}, language: language || "python" })
      .returning();
    res.json(row);
  } catch (err) {
    req.log.error({ err }, "Failed to save project");
    res.status(500).json({ error: "Failed to save project" });
  }
});

projectsRouter.get("/projects/:id", requireAuth, async (req: any, res) => {
  try {
    const [row] = await db
      .select()
      .from(projects)
      .where(and(eq(projects.id, req.params.id), eq(projects.userId, req.userId)));
    if (!row) return res.status(404).json({ error: "Not found" });
    res.json(row);
  } catch (err) {
    req.log.error({ err }, "Failed to get project");
    res.status(500).json({ error: "Failed to get project" });
  }
});

projectsRouter.put("/projects/:id", requireAuth, async (req: any, res) => {
  try {
    const { name, files, language } = req.body;
    const [row] = await db
      .update(projects)
      .set({ name, files, language, updatedAt: new Date() })
      .where(and(eq(projects.id, req.params.id), eq(projects.userId, req.userId)))
      .returning();
    if (!row) return res.status(404).json({ error: "Not found" });
    res.json(row);
  } catch (err) {
    req.log.error({ err }, "Failed to update project");
    res.status(500).json({ error: "Failed to update project" });
  }
});

projectsRouter.delete("/projects/:id", requireAuth, async (req: any, res) => {
  try {
    await db
      .delete(projects)
      .where(and(eq(projects.id, req.params.id), eq(projects.userId, req.userId)));
    res.json({ success: true });
  } catch (err) {
    req.log.error({ err }, "Failed to delete project");
    res.status(500).json({ error: "Failed to delete project" });
  }
});

export default projectsRouter;
