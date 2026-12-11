import { serveTool } from "../worker/serve-tool";
import { removeMetadataTool } from "./remove-metadata";

serveTool(removeMetadataTool);
