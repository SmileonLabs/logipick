import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import dashboardRouter from "./dashboard";
import ordersRouter from "./orders";
import productsRouter from "./products";
import catalogRouter from "./catalog";
import adminRouter from "./admin";
import departmentsRouter from "./departments";
import sourcingRouter from "./sourcing";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(dashboardRouter);
router.use(ordersRouter);
router.use(productsRouter);
router.use(catalogRouter);
router.use(adminRouter);
router.use(departmentsRouter);
router.use(sourcingRouter);

export default router;
