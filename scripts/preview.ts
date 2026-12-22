// npm run preview -- <name>
// Opens Remotion Studio in the browser with projects/<name> loaded.
// Note: props are read once at start. After editing scenes.json, restart the preview.
import { loadProject, projectNameFromArgs, runRemotion, writePropsFile } from "./lib";

const project = loadProject(projectNameFromArgs());
runRemotion(["studio", "src/index.ts", `--props=${writePropsFile(project)}`]);
