// npm run preview -- <name>
// Opens Remotion Studio in the browser with projects/<name> loaded.
// Note: props are read once at start. After editing scenes.json, restart the preview.
import { loadProject, prepareProject, projectNameFromArgs, runRemotion, writePropsFile } from "./lib";

const project = loadProject(projectNameFromArgs());
const propsFile = writePropsFile(project, prepareProject(project, { writeAudio: true }));
runRemotion(["studio", "src/index.ts", `--props=${propsFile}`]);
