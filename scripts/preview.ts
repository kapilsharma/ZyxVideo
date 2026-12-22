// npm run preview -- <name>
// Opens Remotion Studio in the browser with projects/<name> loaded.
// Note: props are read once at start. After editing scenes.json, restart the preview.
import { loadProject, loadTimeline, loadWords, projectNameFromArgs, runRemotion, writePropsFile } from "./lib";

const project = loadProject(projectNameFromArgs());
const words = loadWords(project);
const propsFile = writePropsFile(project, loadTimeline(project, words), words);
runRemotion(["studio", "src/index.ts", `--props=${propsFile}`]);
