import { serveTool } from "../worker/serve-tool";
import { organizeTool } from "./organize";

serveTool(organizeTool);
