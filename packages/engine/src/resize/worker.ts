import { serveTool } from "../worker/serve-tool";
import { resizeTool } from "./resize";

serveTool(resizeTool);
