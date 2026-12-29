import { fileURLToPath } from "node:url";

export const UUID = "com.undreamed.touchgrassng";
export const FOLDER = `${UUID}.sdPlugin`;
export const at = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));
