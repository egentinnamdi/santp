import { Router } from "express";
import { adminRouter } from "./admin.routes.js";
import { authRouter } from "./auth.routes.js";
import { healthRouter } from "./health.routes.js";
import { homeRouter } from "./home.routes.js";
import { notificationRouter } from "./notification.routes.js";
import { searchRouter } from "./search.routes.js";

export const apiRouter = Router();

apiRouter.use("/health", healthRouter);
apiRouter.use("/auth", authRouter);
apiRouter.use("/home", homeRouter);
apiRouter.use("/notifications", notificationRouter);
apiRouter.use("/search", searchRouter);
apiRouter.use("/admin", adminRouter);
