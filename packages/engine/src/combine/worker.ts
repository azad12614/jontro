import { serveTool } from "../worker/serve-tool";
import { combineTool } from "./combine";

serveTool(combineTool);
