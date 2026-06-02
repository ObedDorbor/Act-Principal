import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import usersRouter from "./users";
import classesRouter from "./classes";
import attendanceRouter from "./attendance";
import assignmentsRouter from "./assignments";
import gradesRouter from "./grades";
import messagesRouter from "./messages";
import announcementsRouter from "./announcements";
import aiRouter from "./ai";
import analyticsRouter from "./analytics";
import auditRouter from "./audit";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(usersRouter);
router.use(classesRouter);
router.use(attendanceRouter);
router.use(assignmentsRouter);
router.use(gradesRouter);
router.use(messagesRouter);
router.use(announcementsRouter);
router.use(aiRouter);
router.use(analyticsRouter);
router.use(auditRouter);

export default router;
