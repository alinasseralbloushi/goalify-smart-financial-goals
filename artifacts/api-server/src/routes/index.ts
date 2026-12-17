import { Router, type IRouter } from "express";
import healthRouter from "./health";
import dashboardRouter from "./dashboard";
import goalsRouter from "./goals";
import assistantRouter from "./assistant";

const router: IRouter = Router();

router.use(healthRouter);
router.use(dashboardRouter);
router.use(goalsRouter);
router.use(assistantRouter);

export default router;
