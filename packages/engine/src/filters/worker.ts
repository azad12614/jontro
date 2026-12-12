import { serveTool } from "../worker/serve-tool";
import { filtersTool } from "./filters";

serveTool(filtersTool());
