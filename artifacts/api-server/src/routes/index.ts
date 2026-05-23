import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import usersRouter from "./users";
import adminRouter from "./admin";
import ngoRouter from "./ngo";
import providersRouter from "./providers";
import driversRouter from "./drivers";
import citizensRouter from "./citizens";
import zonesRouter from "./zones";
import notificationsRouter from "./notifications";
import paymentsRouter from "./payments";
import demoRouter from "./demo";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use("/users", usersRouter);
router.use("/admin", adminRouter);
router.use("/ngos", ngoRouter);
router.use("/providers", providersRouter);
router.use("/drivers", driversRouter);
router.use("/citizens", citizensRouter);
router.use("/zones", zonesRouter);
router.use("/notifications", notificationsRouter);
router.use("/payments", paymentsRouter);
router.use("/demo", demoRouter);

export default router;
