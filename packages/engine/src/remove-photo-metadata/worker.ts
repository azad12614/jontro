import { serveTool } from "../worker/serve-tool";
import { removePhotoMetadataTool } from "./remove-photo-metadata";

serveTool(removePhotoMetadataTool);
